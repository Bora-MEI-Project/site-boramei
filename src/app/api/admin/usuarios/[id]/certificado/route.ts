import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getUsuarioLogado } from '@/lib/auth';
import { isAdmin } from '@/lib/adminAuth';
import { pool, query } from '@/lib/db';
import { consumirTentativas } from '@/lib/rateLimit';
import { lerPfx, ErroCertificado } from '@/lib/certificado/ler-pfx';
import { cifrarCertificado, ErroKms } from '@/lib/certificado/kms';
import {
  EXTENSOES_CERTIFICADO,
  HEADER_ACAO_CERTIFICADO,
  LIMITE_CERTIFICADO_BYTES,
  type CodigoErroCertificado,
  type RespostaImportacaoErro,
  type RespostaImportacaoOk,
} from '@/lib/admin/certificado-contrato';

// ─────────────────────────────────────────────────────────────
// POST /api/admin/usuarios/[id]/certificado — importa o certificado A1 de um
// usuário pela ficha do admin (src/components/admin/ImportarCertificado.tsx).
// Contrato e checklist de segurança em src/lib/admin/certificado-contrato.ts.
//
// Abre o .pfx com a senha aqui no servidor (titular, CNPJ, validade), recusa
// senha errada / vencido / CNPJ diferente do cadastro, cifra no Infisical KMS
// no formato que o n8n decifra e grava como o certificado ativo do usuário,
// marcando o anterior como 'substituido'. O arquivo e a senha nunca são
// gravados nem logados em claro.
// ─────────────────────────────────────────────────────────────

export const runtime = 'nodejs';

const STATUS_POR_CODIGO: Partial<Record<CodigoErroCertificado, number>> = {
  arquivo_ausente: 400,
  senha_ausente: 400,
  arquivo_grande: 413,
  arquivo_invalido: 422,
  senha_incorreta: 422,
  certificado_vencido: 422,
  certificado_sem_cnpj: 422,
  usuario_sem_cnpj: 422,
  cnpj_divergente: 422,
  usuario_nao_encontrado: 404,
  limite_tentativas: 429,
  erro_kms: 502,
  erro_interno: 500,
};

function erro(codigo: CodigoErroCertificado, extra: Omit<RespostaImportacaoErro, 'codigo'> = {}): NextResponse {
  return NextResponse.json({ codigo, ...extra } satisfies RespostaImportacaoErro, { status: STATUS_POR_CODIGO[codigo] ?? 400 });
}

/** O pedido veio do próprio site? (a sessão é cookie: isso barra um POST forjado de outro domínio) */
function mesmaOrigem(request: NextRequest): boolean {
  const origem = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origem || !host) return false;
  try {
    return new URL(origem).host === host;
  } catch {
    return false;
  }
}

interface UsuarioRow {
  id: number;
  cnpj: string | null;
}

interface CertificadoGravadoRow {
  id: number;
  substituiu_id: number | null;
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  // 1) sessão + admin + origem, antes de ler o corpo
  const sessao = await getUsuarioLogado(request);
  if (!sessao) return NextResponse.json({ mensagem: 'Não autenticado.' }, { status: 401 });
  if (!(await isAdmin(sessao.usuarioId))) return NextResponse.json({ mensagem: 'Acesso negado.' }, { status: 403 });

  const [nomeHeader, valorHeader] = Object.entries(HEADER_ACAO_CERTIFICADO)[0];
  if (!mesmaOrigem(request) || request.headers.get(nomeHeader) !== valorHeader) {
    return NextResponse.json({ mensagem: 'Acesso negado.' }, { status: 403 });
  }

  const { id } = await params;
  const usuarioId = Number(id);
  if (!Number.isInteger(usuarioId) || usuarioId <= 0) return erro('usuario_nao_encontrado');

  // 2) limite de tentativas por admin (protege a adivinhação de senha de certificado)
  const limite = await consumirTentativas([{ chave: `certificado:admin:${sessao.usuarioId}`, limite: 10 }]);
  if (limite.bloqueado) return erro('limite_tentativas');

  // 3) tamanho antes de processar (o form manda poucos KB; folga para o multipart)
  const tamanhoDeclarado = Number(request.headers.get('content-length') ?? 0);
  if (tamanhoDeclarado > LIMITE_CERTIFICADO_BYTES + 16 * 1024) return erro('arquivo_grande');

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return erro('arquivo_ausente');
  }
  const arquivo = form.get('arquivo');
  const senha = form.get('senha');
  if (!(arquivo instanceof File) || arquivo.size === 0) return erro('arquivo_ausente');
  if (typeof senha !== 'string' || senha.length === 0) return erro('senha_ausente');
  if (arquivo.size > LIMITE_CERTIFICADO_BYTES) return erro('arquivo_grande');
  if (!EXTENSOES_CERTIFICADO.some((ext) => arquivo.name.toLowerCase().endsWith(ext))) return erro('arquivo_invalido');

  const [usuario] = await query<UsuarioRow>('SELECT id, cnpj FROM bora_mei_core.usuarios WHERE id = $1', [usuarioId]);
  if (!usuario) return erro('usuario_nao_encontrado');
  const cnpjCadastro = (usuario.cnpj ?? '').replace(/\D/g, '');
  if (cnpjCadastro.length !== 14) return erro('usuario_sem_cnpj');

  const pfx = Buffer.from(await arquivo.arrayBuffer());
  try {
    // 4) abrir e conferir
    let dados;
    try {
      dados = lerPfx(pfx, senha);
    } catch (e) {
      if (e instanceof ErroCertificado) return erro(e.codigo);
      throw e;
    }
    if (dados.fimValidade.getTime() <= Date.now()) return erro('certificado_vencido', { validoAte: dados.validoAte });
    if (dados.cnpj !== cnpjCadastro) return erro('cnpj_divergente', { cnpjCertificado: dados.cnpj });

    // 5) cifrar no KMS (mesmo formato que o n8n decifra)
    let cifrado;
    try {
      cifrado = await cifrarCertificado(pfx, senha);
    } catch (e) {
      if (e instanceof ErroKms) {
        console.error('[certificado] KMS:', e.message);
        return erro('erro_kms');
      }
      throw e;
    }

    // 6) gravar: o ativo anterior vira 'substituido' ANTES do INSERT (índice único de um ativo
    //    por usuário) e o número da próxima DPS continua de onde parou (DPS repetida é recusada)
    const cliente = await pool.connect();
    let gravado: CertificadoGravadoRow;
    try {
      await cliente.query('BEGIN');
      const anteriores = await cliente.query<{ id: number }>(
        `UPDATE bora_mei_core.certificados_digitais
            SET status = 'substituido', atualizado_em = NOW()
          WHERE usuario_id = $1 AND status = 'ativo'
          RETURNING id`,
        [usuarioId]
      );
      const { rows } = await cliente.query<CertificadoGravadoRow>(
        `INSERT INTO bora_mei_core.certificados_digitais
           (usuario_id, pfx_cifrado, senha_cifrada, kms_key_id, valido_de, valido_ate, data_upload, status, prox_ndps)
         SELECT $1, $2, $3, $4, $5::date, $6::date, NOW(), 'ativo',
                COALESCE((SELECT max(prox_ndps) FROM bora_mei_core.certificados_digitais WHERE usuario_id = $1), 1)
         RETURNING id, $7::bigint AS substituiu_id`,
        [usuarioId, cifrado.pfxCifrado, cifrado.senhaCifrada, cifrado.kmsKeyId, dados.validoDe, dados.validoAte,
          anteriores.rows[0]?.id ?? null]
      );
      await cliente.query('COMMIT');
      gravado = rows[0];
    } catch (e) {
      await cliente.query('ROLLBACK').catch(() => {});
      throw e;
    } finally {
      cliente.release();
    }

    return NextResponse.json(
      {
        certificado: {
          id: gravado.id,
          titular: dados.titular,
          cnpj: dados.cnpj,
          emissor: dados.emissor,
          validoDe: dados.validoDe,
          validoAte: dados.validoAte,
          substituiuId: gravado.substituiu_id,
        },
      } satisfies RespostaImportacaoOk,
      { status: 201 }
    );
  } catch (e) {
    // nunca loga o arquivo nem a senha — só o tipo do erro
    console.error('[certificado] falha ao importar:', e instanceof Error ? e.message : 'erro desconhecido');
    return erro('erro_interno');
  } finally {
    pfx.fill(0);
  }
}
