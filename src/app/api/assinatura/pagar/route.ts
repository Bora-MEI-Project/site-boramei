import { NextRequest, NextResponse } from 'next/server';
import { getUsuarioLogado } from '@/lib/auth';
import { query } from '@/lib/db';
import { chamarCheckoutN8n } from '@/lib/n8n.server';
import { isPlanoId } from '@/lib/planos';
import { buscarAssinaturaCliente } from '@/lib/assinaturaCliente';
import { consumirTentativas, ipDoCliente, regrasCartao, respostaBloqueada } from '@/lib/rateLimit';

/**
 * Pagamento da assinatura pela área do cliente (tela "Minha assinatura").
 *
 * Quem já tem conta paga aqui, logado: o cadastro vem do banco (não do navegador), então não há
 * e-mail/CPF para conferir nem senha para trocar. Usa o mesmo fluxo de checkout do n8n, que encontra
 * o cadastro pelo e-mail + CPF e reaproveita a conta e a assinatura, com o plano escolhido agora.
 * Sempre cobra na hora (sem teste grátis).
 */

interface PagarBody {
  plano: string;
  metodo: 'cartao' | 'pix';
  turnstileToken?: string;
  cardToken?: string;
  titular?: string;
  cpfTitular?: string;
  idempotencyKey?: string;
}

interface CadastroRow {
  nome: string;
  email: string;
  cpf: string;
  whatsapp: string;
  cnpj: string | null;
  cep: string | null;
  endereco_numero: string | null;
  senha_hash: string | null;
}

const so = (v: string | null) => (v ?? '').replace(/\D/g, '');

export async function POST(request: NextRequest): Promise<NextResponse> {
  const sessao = await getUsuarioLogado(request);
  if (!sessao) {
    return NextResponse.json({ sucesso: false, mensagem: 'Sua sessão expirou. Entre de novo.' }, { status: 401 });
  }

  let body: PagarBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ sucesso: false, mensagem: 'Corpo da requisição inválido.' }, { status: 400 });
  }

  if (!isPlanoId(body.plano)) {
    return NextResponse.json({ sucesso: false, mensagem: 'Plano inválido.' }, { status: 400 });
  }
  if (body.metodo !== 'cartao' && body.metodo !== 'pix') {
    return NextResponse.json({ sucesso: false, mensagem: 'Forma de pagamento inválida.' }, { status: 400 });
  }

  const limite = await consumirTentativas([{ chave: `assinatura-pagar:${sessao.usuarioId}`, limite: 15 }]);
  if (limite.bloqueado) {
    const { corpo, init } = respostaBloqueada(limite.esperarSegundos);
    return NextResponse.json(corpo, init);
  }

  const assinatura = await buscarAssinaturaCliente(sessao.usuarioId);
  if (assinatura?.situacao === 'ativa') {
    return NextResponse.json({
      sucesso: false,
      mensagem: 'Sua assinatura já está ativa. Para trocar de plano, fale com a gente em contato@boramei.cloud.',
    });
  }

  const [cadastro] = await query<CadastroRow>(
    `SELECT nome, email, cpf, whatsapp, cnpj, cep, endereco_numero, senha_hash
       FROM bora_mei_core.usuarios WHERE id = $1`,
    [sessao.usuarioId]
  );
  if (!cadastro || !cadastro.email || so(cadastro.cpf).length !== 11 || !cadastro.senha_hash) {
    return NextResponse.json({
      sucesso: false,
      mensagem: 'Seu cadastro está incompleto (e-mail ou CPF). Fale com a gente em contato@boramei.cloud.',
    });
  }

  // Cartão: mesmos limites do checkout público (contra teste de cartão roubado).
  if (body.metodo === 'cartao') {
    const limiteCartao = await consumirTentativas(
      regrasCartao({ ip: ipDoCliente(request), email: cadastro.email, cpf: so(cadastro.cpf), cpfTitular: so(body.cpfTitular ?? null) || undefined })
    );
    if (limiteCartao.bloqueado) {
      const { corpo, init } = respostaBloqueada(limiteCartao.esperarSegundos);
      return NextResponse.json(corpo, init);
    }
  }

  // O WhatsApp é gravado com DDD + 9 + número (11 dígitos), como no checkout.
  const whatsapp = so(cadastro.whatsapp).replace(/^55(?=\d{10,11}$)/, '').replace(/^(\d{2})(\d{8})$/, '$19$2');

  const n8nResponse = await chamarCheckoutN8n({
      plano: body.plano,
      metodo: body.metodo,
      turnstileToken: body.turnstileToken,
      cliente: {
        nome: cadastro.nome,
        email: cadastro.email.toLowerCase(),
        cpf: so(cadastro.cpf),
        whatsapp,
        cnpj: so(cadastro.cnpj),
        endereco: { cep: so(cadastro.cep), numero: (cadastro.endereco_numero ?? '').trim() },
        // a senha da conta continua a mesma (o n8n regrava o hash que já existe)
        senha_hash: cadastro.senha_hash,
      },
      ...(body.metodo === 'cartao' && {
        cardToken: body.cardToken,
        titular: body.titular,
        cpfTitular: body.cpfTitular,
        idempotencyKey: body.idempotencyKey,
      }),
      trial_dias: 0,
  });

  const data: unknown = await n8nResponse.json().catch(() => null);
  return NextResponse.json(data, { status: n8nResponse.status });
}
