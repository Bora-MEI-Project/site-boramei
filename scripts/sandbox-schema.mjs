// ─────────────────────────────────────────────────────────────
// Recria o schema bora_mei_sandbox: cópia VAZIA da parte de assinaturas de
// bora_mei_core (tabelas, views, funções e triggers), usada pelos fluxos
// "(SANDBOX)" do n8n — checkout com PagBank sandbox e Efí homologação.
//
// Clientes de teste ficam isolados: não aparecem no admin, não entram na
// cobrança real nem nos números. Só o catálogo (planos, campanhas) é copiado.
//
// Rodar de novo apaga tudo do sandbox e recria a partir do estado atual de
// bora_mei_core (use depois de uma migration que mexa nessas tabelas):
//   npm run db:sandbox
// ─────────────────────────────────────────────────────────────

import path from 'node:path';
import pg from 'pg';

const ORIGEM = 'bora_mei_core';
const SANDBOX = 'bora_mei_sandbox';

// tabelas que o checkout lê/grava (direto ou pelas pontes)
const TABELAS = ['usuarios', 'planos', 'campanhas', 'assinaturas', 'metodos_pagamento', 'cobrancas', 'cobrancas_pix', 'mei_profiles'];
// só estas levam os dados junto (catálogo)
const COM_DADOS = ['planos', 'campanhas'];
// na ordem de dependência
const VIEWS = ['v_assinatura_viva', 'v_assinatura_esperada', 'v_assinaturas_divergencias', 'v_assinatura_cliente'];

try {
  process.loadEnvFile(path.resolve(import.meta.dirname, '..', '.env'));
} catch {
  // sem .env: usa as variáveis do ambiente
}

const url = process.env.MIGRATIONS_DATABASE_URL || process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL não configurada');

const trocarSchema = (sql) => sql.replaceAll(`${ORIGEM}.`, `${SANDBOX}.`);

const cliente = new pg.Client({ connectionString: url });
await cliente.connect();
const q = async (sql, params) => (await cliente.query(sql, params)).rows;

try {
  await q('BEGIN');
  await q(`DROP SCHEMA IF EXISTS ${SANDBOX} CASCADE`);
  await q(`CREATE SCHEMA ${SANDBOX}`);

  for (const tabela of TABELAS) {
    await q(`CREATE TABLE ${SANDBOX}.${tabela} (LIKE ${ORIGEM}.${tabela} INCLUDING ALL)`);
    // id serial: sequência própria (começa em 900000 para nunca confundir com cliente real)
    const seriais = await q(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = $1 AND table_name = $2 AND column_default LIKE 'nextval(%'`,
      [ORIGEM, tabela]
    );
    for (const { column_name: coluna } of seriais) {
      const seq = `${SANDBOX}.${tabela}_${coluna}_seq`;
      await q(`CREATE SEQUENCE ${seq} START 900000 OWNED BY ${SANDBOX}.${tabela}.${coluna}`);
      await q(`ALTER TABLE ${SANDBOX}.${tabela} ALTER COLUMN ${coluna} SET DEFAULT nextval('${seq}')`);
    }
    // identidade (GENERATED ... AS IDENTITY) já vem nova pelo LIKE; só afasta dos ids reais
    const identidades = await q(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = $1 AND table_name = $2 AND is_identity = 'YES'`,
      [ORIGEM, tabela]
    );
    for (const { column_name: coluna } of identidades) {
      await q(`ALTER TABLE ${SANDBOX}.${tabela} ALTER COLUMN ${coluna} RESTART WITH 900000`);
    }
    if (COM_DADOS.includes(tabela)) {
      await q(`INSERT INTO ${SANDBOX}.${tabela} SELECT * FROM ${ORIGEM}.${tabela}`);
    }
  }

  for (const view of VIEWS) {
    const [{ def }] = await q(`SELECT pg_get_viewdef($1::regclass, true) AS def`, [`${ORIGEM}.${view}`]);
    await q(`CREATE VIEW ${SANDBOX}.${view} AS ${trocarSchema(def)}`);
  }

  // triggers das tabelas copiadas + as funções que elas chamam (e as que essas chamam)
  const triggers = await q(
    `SELECT t.tgname, c.relname AS tabela, pg_get_triggerdef(t.oid) AS def, t.tgfoid::regprocedure::text AS funcao
       FROM pg_trigger t
       JOIN pg_class c ON c.oid = t.tgrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = $1 AND c.relname = ANY($2) AND NOT t.tgisinternal`,
    [ORIGEM, TABELAS]
  );
  const funcoes = await q(
    `SELECT p.proname, pg_get_functiondef(p.oid) AS def
       FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = $1 AND p.prokind = 'f'`,
    [ORIGEM]
  );
  const precisa = new Set(triggers.map((t) => t.funcao.replace(/^.*\./, '').replace(/\(.*$/, '')));
  // fecha a lista: função chamada por outra função já incluída
  for (let mudou = true; mudou; ) {
    mudou = false;
    for (const f of funcoes) {
      if (precisa.has(f.proname)) continue;
      if ([...precisa].some((nome) => funcoes.find((g) => g.proname === nome)?.def.includes(`${ORIGEM}.${f.proname}(`))) {
        precisa.add(f.proname);
        mudou = true;
      }
    }
  }
  for (const f of funcoes.filter((f) => precisa.has(f.proname))) {
    await q(trocarSchema(f.def));
  }
  for (const t of triggers) {
    await q(trocarSchema(t.def));
  }

  await q('COMMIT');
  console.log(`[sandbox] ${SANDBOX} recriado:`);
  console.log(`  tabelas: ${TABELAS.join(', ')} (dados só em ${COM_DADOS.join(', ')})`);
  console.log(`  views:   ${VIEWS.join(', ')}`);
  console.log(`  funções: ${[...precisa].join(', ')}`);
  console.log(`  triggers: ${triggers.map((t) => `${t.tabela}.${t.tgname}`).join(', ')}`);
} catch (erro) {
  await q('ROLLBACK').catch(() => {});
  console.error('[sandbox] falhou, nada foi alterado:', erro.message);
  process.exitCode = 1;
} finally {
  await cliente.end();
}
