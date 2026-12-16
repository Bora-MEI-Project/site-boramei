import { query } from './db';

/**
 * O checkout público é só para quem ainda NÃO tem conta. Quem já tem cadastro (pré-cadastro pelo
 * WhatsApp, teste encerrado, acesso pausado, Pix abandonado...) paga pela área do cliente, logado,
 * na tela "Minha assinatura" (/assinatura): lá o cadastro vem do banco e não há dado para conferir.
 *
 * Aqui o servidor procura uma conta com o mesmo e-mail, CPF ou WhatsApp e, se achar, devolve a
 * mensagem para entrar na conta, com o e-mail do cadastro mascarado.
 */

interface ContaRow {
  email: string | null;
  tem_senha: boolean;
}

export type ResultadoConta = { ok: true } | { ok: false; codigo: string; mensagem: string; temSenha: boolean };

/** "maria.silva@gmail.com" -> "ma*********@gmail.com" */
export function mascararEmail(email: string | null): string {
  if (!email || !email.includes('@')) return 'o e-mail do seu cadastro';
  const [nome, dominio] = email.split('@');
  return nome.slice(0, 2) + '*'.repeat(Math.max(nome.length - 2, 3)) + '@' + dominio;
}

/** WhatsApp com DDD, sem o 9 da frente (há registros com e sem o 9). */
const zap = (v: string) => v.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '').replace(/^(\d{2})9(\d{8})$/, '$1$2');

export async function contaJaExiste(dados: { email: string; cpf: string; whatsapp: string }): Promise<ResultadoConta> {
  const [conta] = await query<ContaRow>(
    `SELECT u.email, (u.senha_hash IS NOT NULL) AS tem_senha
       FROM bora_mei_core.usuarios u
      WHERE lower(u.email) = $1
         OR regexp_replace(COALESCE(u.cpf, ''), '\\D', '', 'g') = $2
         OR regexp_replace(regexp_replace(regexp_replace(COALESCE(u.whatsapp, ''), '\\D', '', 'g'), '^55(?=[0-9]{10,11}$)', ''), '^([0-9]{2})9([0-9]{8})$', '\\1\\2') = $3
      ORDER BY (lower(u.email) = $1) DESC
      LIMIT 1`,
    [dados.email, dados.cpf, zap(dados.whatsapp)]
  );
  if (!conta) return { ok: true };

  const email = mascararEmail(conta.email);
  return {
    ok: false,
    codigo: 'CONTA_EXISTENTE',
    temSenha: conta.tem_senha,
    mensagem: conta.tem_senha
      ? `Você já tem conta no BoraMEI (e-mail ${email}). Entre na sua conta para ativar o plano em "Minha assinatura".`
      : `Você já tem cadastro no BoraMEI (e-mail ${email}). Toque em "Crie sua senha" na tela de login, com esse e-mail e o seu CPF, e depois ative o plano em "Minha assinatura".`,
  };
}
