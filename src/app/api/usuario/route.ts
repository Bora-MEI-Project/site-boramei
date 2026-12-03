import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { getUsuarioLogado } from '@/lib/auth';
import { query } from '@/lib/db';

interface UsuarioRow {
  nome: string;
  email: string;
  whatsapp: string;
  cnpj: string | null;
  cep: string | null;
  enderecoNumero: string | null;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const usuario = await getUsuarioLogado(request);
  if (!usuario) {
    return NextResponse.json({ mensagem: 'Não autenticado.' }, { status: 401 });
  }

  const linhas = await query<UsuarioRow>(
    `SELECT nome, email, whatsapp, cnpj, cep, endereco_numero AS "enderecoNumero"
       FROM bora_mei_core.usuarios WHERE id = $1 LIMIT 1`,
    [usuario.usuarioId]
  );

  const dados = linhas[0];
  if (!dados) {
    return NextResponse.json({ mensagem: 'Usuário não encontrado.' }, { status: 404 });
  }

  return NextResponse.json({
    nome: dados.nome,
    email: dados.email,
    whatsapp: dados.whatsapp,
    cnpj: dados.cnpj,
    cep: dados.cep,
    enderecoNumero: dados.enderecoNumero,
  });
}

interface AtualizarUsuarioBody {
  senhaAtual?: unknown;
  email?: unknown;
  whatsapp?: unknown;
  cnpj?: unknown;
  cep?: unknown;
  enderecoNumero?: unknown;
}

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * O CEP do cadastro define o município do MEI nas notas fiscais (NFS-e e
 * NF-e): um CEP inexistente trava a emissão. Por isso, quando o CEP muda, ele
 * é conferido no ViaCEP antes de salvar. null = ViaCEP fora do ar.
 */
async function cepExiste(cep: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (res.status === 400) return false;
    if (!res.ok) return null;
    const dados: { erro?: unknown; ibge?: unknown } = await res.json();
    return !dados.erro && typeof dados.ibge === 'string' && /^\d{7}$/.test(dados.ibge);
  } catch {
    return null;
  }
}

/**
 * Atualiza e-mail, WhatsApp, CNPJ, CEP e número do endereço do usuário logado. Exige a senha atual no
 * corpo (mesma verificação por bcrypt do login) — sem isso, uma sessão
 * roubada seria suficiente para trocar o e-mail/WhatsApp de contato de outra
 * pessoa, sem nunca ter tido acesso à senha dela.
 */
export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const usuario = await getUsuarioLogado(request);
  if (!usuario) {
    return NextResponse.json({ mensagem: 'Não autenticado.' }, { status: 401 });
  }

  let body: AtualizarUsuarioBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ mensagem: 'Corpo da requisição inválido.' }, { status: 400 });
  }

  const senhaAtual = typeof body.senhaAtual === 'string' ? body.senhaAtual : '';
  if (!senhaAtual) {
    return NextResponse.json(
      { mensagem: 'Informe sua senha atual para confirmar a alteração.' },
      { status: 400 }
    );
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.replace(/\D/g, '') : '';
  const cnpjDigitos = typeof body.cnpj === 'string' ? body.cnpj.replace(/\D/g, '') : '';

  if (!REGEX_EMAIL.test(email)) {
    return NextResponse.json({ mensagem: 'Informe um e-mail válido.' }, { status: 400 });
  }
  if (whatsapp.length !== 11) {
    return NextResponse.json(
      { mensagem: 'Informe um WhatsApp válido, com DDD (11 dígitos).' },
      { status: 400 }
    );
  }
  if (cnpjDigitos && cnpjDigitos.length !== 14) {
    return NextResponse.json(
      { mensagem: 'Informe um CNPJ válido (14 dígitos) ou deixe em branco.' },
      { status: 400 }
    );
  }
  const cnpj = cnpjDigitos || null;

  const cep = typeof body.cep === 'string' ? body.cep.replace(/\D/g, '') : '';
  if (cep.length !== 8) {
    return NextResponse.json({ mensagem: 'Informe um CEP válido (8 dígitos).' }, { status: 400 });
  }
  const enderecoNumero =
    typeof body.enderecoNumero === 'string' ? body.enderecoNumero.trim().slice(0, 50) || null : null;

  const linhaSenha = await query<{ senha_hash: string | null; cep: string | null }>(
    'SELECT senha_hash, cep FROM bora_mei_core.usuarios WHERE id = $1 LIMIT 1',
    [usuario.usuarioId]
  );
  const senhaHash = linhaSenha[0]?.senha_hash;
  if (!senhaHash || !(await bcrypt.compare(senhaAtual, senhaHash))) {
    return NextResponse.json({ mensagem: 'Senha atual incorreta.' }, { status: 401 });
  }

  if (cep !== linhaSenha[0]?.cep) {
    const existe = await cepExiste(cep);
    if (existe === false) {
      return NextResponse.json(
        { mensagem: 'Não encontramos esse CEP. Confira os números e tente de novo.', codigo: 'CEP_INEXISTENTE' },
        { status: 400 }
      );
    }
    if (existe === null) {
      return NextResponse.json(
        { mensagem: 'Não conseguimos confirmar o CEP agora. Tente de novo em alguns minutos.' },
        { status: 503 }
      );
    }
  }

  const emailEmUso = await query<{ id: number }>(
    'SELECT id FROM bora_mei_core.usuarios WHERE email = $1 AND id != $2 LIMIT 1',
    [email, usuario.usuarioId]
  );
  if (emailEmUso.length > 0) {
    return NextResponse.json(
      { mensagem: 'Este e-mail já está em uso por outra conta.', codigo: 'EMAIL_DUPLICADO' },
      { status: 409 }
    );
  }

  const whatsappEmUso = await query<{ id: number }>(
    'SELECT id FROM bora_mei_core.usuarios WHERE whatsapp = $1 AND id != $2 LIMIT 1',
    [whatsapp, usuario.usuarioId]
  );
  if (whatsappEmUso.length > 0) {
    return NextResponse.json(
      { mensagem: 'Este WhatsApp já está em uso por outra conta.', codigo: 'WHATSAPP_DUPLICADO' },
      { status: 409 }
    );
  }

  try {
    await query(
      `UPDATE bora_mei_core.usuarios
       SET email = $1, whatsapp = $2, cnpj = $3, cep = $4, endereco_numero = $5, updated_at = NOW()
       WHERE id = $6`,
      [email, whatsapp, cnpj, cep, enderecoNumero, usuario.usuarioId]
    );
  } catch (erro) {
    // usuarios.email tem UNIQUE no banco (whatsapp não) — o SELECT acima já
    // cobre o caso comum, isso aqui só pega a corrida rara de duas
    // requisições simultâneas tentando o mesmo e-mail ao mesmo tempo.
    if (erro instanceof Error && 'code' in erro && erro.code === '23505') {
      return NextResponse.json(
        { mensagem: 'Este e-mail já está em uso por outra conta.', codigo: 'EMAIL_DUPLICADO' },
        { status: 409 }
      );
    }
    throw erro;
  }

  return NextResponse.json({ sucesso: true, email, whatsapp, cnpj, cep, enderecoNumero });
}
