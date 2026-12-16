/**
 * Chamada ao checkout do n8n — SÓ no servidor (rotas /api/checkout e /api/assinatura/pagar).
 *
 * O webhook do checkout só aceita pedidos com o segredo N8N_CHECKOUT_SECRET no cabeçalho
 * x-boramei-checkout (achado A do plano de segurança). O segredo é uma variável de ambiente sem
 * NEXT_PUBLIC_, então nunca vai para o navegador; a URL do checkout também não sai mais no
 * código do navegador (src/lib/pagamentos.ts deixou de exportá-la).
 */
import { PAGAMENTOS_SANDBOX } from './pagamentos';

const URL_CHECKOUT = `https://n8n.boramei.cloud/webhook/boramei-checkout${PAGAMENTOS_SANDBOX ? '-sandbox' : ''}`;

export async function chamarCheckoutN8n(corpo: unknown): Promise<Response> {
  const segredo = process.env.N8N_CHECKOUT_SECRET;
  if (!segredo) {
    // Sem o segredo o n8n recusa o pedido: falha aqui, com uma mensagem clara no log do servidor.
    console.error('N8N_CHECKOUT_SECRET não configurado: o checkout do n8n vai recusar o pedido.');
  }
  return fetch(URL_CHECKOUT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(segredo && { 'x-boramei-checkout': segredo }) },
    body: JSON.stringify(corpo),
  });
}
