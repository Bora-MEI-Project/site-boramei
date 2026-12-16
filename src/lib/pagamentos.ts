import type { PlanoId } from "./planos";

declare global {
  interface Window {
    PagSeguro?: any;
  }
}

// --- CONFIGURAÇÃO ---
/**
 * Modo sandbox (NEXT_PUBLIC_PAGAMENTOS_SANDBOX=true, só para teste local): o checkout vai para os
 * fluxos "(SANDBOX)" do n8n — PagBank sandbox, Efí homologação e banco no schema bora_mei_sandbox,
 * sem WhatsApp. Nunca ligar no Easypanel.
 */
export const PAGAMENTOS_SANDBOX = process.env.NEXT_PUBLIC_PAGAMENTOS_SANDBOX === 'true';

// A chave pública do PagBank (cifra o cartão no navegador) é diferente no sandbox.
const PUBLIC_KEY = (PAGAMENTOS_SANDBOX
  ? process.env.NEXT_PUBLIC_PAGBANK_PUBLIC_KEY_SANDBOX
  : process.env.NEXT_PUBLIC_PAGBANK_PUBLIC_KEY) || '';

const N8N_BASE = "https://n8n.boramei.cloud/webhook";
const SUFIXO_N8N = PAGAMENTOS_SANDBOX ? '-sandbox' : '';
/** URL real do n8n — usada só pela rota interna /api/checkout (server-side), nunca chamada direto do navegador. */
export const URL_CHECKOUT = `${N8N_BASE}/boramei-checkout${SUFIXO_N8N}`;
const URL_STATUS = `${N8N_BASE}/boramei-status-pedido${SUFIXO_N8N}`;
/** O checkout do navegador fala com a nossa API route, que hasheia a senha antes de repassar ao n8n. */
const URL_CHECKOUT_PROXY = "/api/checkout";

// TESTE: na homologação, a Efí confirma sozinha pagamentos abaixo de R$10 —
// desativa a exigência e o envio de idRec pra simplificar o teste do polling
// de confirmação. Voltar para `true` antes de produção.
const EXIGIR_ID_REC = false;

// --- TIPAGENS ---
export interface ClienteData {
  nome: string;
  email: string;
  cpf: string;
  whatsapp: string;
  /** Opcional: preenchido só quando o MEI já está aberto. */
  cnpj?: string;
  cep: string;
  numero: string;
}

export interface CartaoData {
  nome: string;
  cpf: string;
  numero: string;
  validade: string;
  cvv: string;
}

export interface ProcessCheckoutParams {
  plano: PlanoId;
  metodo: 'cartao' | 'pix';
  cliente: ClienteData;
  /** Senha definida pelo MEI no checkout, usada depois para entrar na área do cliente. */
  senha: string;
  cartao?: CartaoData;
  turnstileToken?: string;
  /** Código do link promocional (?cupom=). Só o código: o efeito dele é decidido no servidor. */
  cupom?: string;
}

export type CardStatus = 'aprovado' | 'recusado' | 'analise';

export interface CheckoutResult {
  sucesso: boolean;
  mensagem?: string;
  /** EMAIL_DUPLICADO, CPF_DUPLICADO, WHATSAPP_DUPLICADO, ou outro código vindo do n8n. */
  codigo?: string;
  cardStatus?: CardStatus;
  pixData?: {
    orderId: string;
    copiaECola: string;
    /** Id da recorrência na Efí — obrigatório: sem ele o n8n não consegue checar se o cliente rejeitou/cancelou a recorrência. */
    idRec: string;
    expiraEm: string | null;
  };
}

export interface StatusPedido {
  pago: boolean;
  status: string;
}

// --- CARREGADOR DO SDK ---
let scriptLoadingPromise: Promise<void> | null = null;

const loadPagBankScript = (): Promise<void> => {
  if (window.PagSeguro) return Promise.resolve();
  if (scriptLoadingPromise) return scriptLoadingPromise;

  scriptLoadingPromise = new Promise((resolve, reject) => {
    const existente = document.querySelector('script[src*="pagseguro.min.js"]');
    if (existente) {
      // A tag existe, mas pode ainda não ter carregado.
      if (window.PagSeguro) {
        resolve();
      } else {
        existente.addEventListener('load', () => resolve());
        existente.addEventListener('error', () => {
          scriptLoadingPromise = null;
          reject(new Error("Não foi possível carregar o SDK do PagBank."));
        });
      }
      return;
    }

    const script = document.createElement("script");
    script.src = "https://assets.pagseguro.com.br/checkout-sdk-js/rc/dist/browser/pagseguro.min.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptLoadingPromise = null;
      reject(new Error("Não foi possível carregar o SDK do PagBank."));
    };
    document.body.appendChild(script);
  });

  return scriptLoadingPromise;
};

// --- HELPERS ---

/** Remove acentos, força maiúsculas e corta em 30 caracteres (limite do PagBank). */
function normalizarTitular(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim()
    .slice(0, 30);
}

/** Aceita objeto ou array de um item, para tolerar mudanças no Respond do n8n. */
function primeiroItem(data: any): any {
  return Array.isArray(data) ? data[0] : data;
}

// --- CHAVE DE IDEMPOTÊNCIA ---
// Vive no módulo, então sobrevive entre chamadas de processarCheckout.
let chaveAtual: string | null = null;

function obterChave(): string {
  if (!chaveAtual) chaveAtual = crypto.randomUUID();
  return chaveAtual;
}

/** Chame quando a próxima tentativa for uma cobrança legitimamente nova. */
function renovarChave(): void {
  chaveAtual = null;
}

// --- CRIPTOGRAFIA DO CARTÃO ---
async function encryptCardData(cartao: CartaoData): Promise<string> {
  await loadPagBankScript();

  const [expMonth, rawExpYear] = cartao.validade.trim().split("/");
  if (!expMonth || !rawExpYear) {
    throw new Error("Informe a validade no formato MM/AA.");
  }

  const cleanNumber = cartao.numero.replace(/\D/g, "");
  const cleanYear = rawExpYear.trim();
  const expYear = cleanYear.length === 2 ? `20${cleanYear}` : cleanYear;

  const card = window.PagSeguro.encryptCard({
    publicKey: PUBLIC_KEY,
    holder: normalizarTitular(cartao.nome),
    number: cleanNumber,
    securityCode: cartao.cvv.trim(),
    expMonth: expMonth.trim(),
    expYear: expYear,
  });

  if (card.hasErrors) {
    const erro = card.errors?.[0]?.message || "Verifique os dados do cartão.";
    throw new Error(erro);
  }

  return card.encryptedCard;
}

// --- CHECKOUT ---
export async function processarCheckout({
  plano,
  metodo,
  cliente,
  senha,
  cartao,
  turnstileToken,
  cupom
}: ProcessCheckoutParams): Promise<CheckoutResult> {
  try {
    let cardToken = "";
    let titular = "";
    let cpfTitular = "";

    if (metodo === 'cartao') {
      if (!cartao) throw new Error("Preencha os dados do cartão.");
      cardToken = await encryptCardData(cartao);
      titular = normalizarTitular(cartao.nome);
      cpfTitular = cartao.cpf.replace(/\D/g, "");
    }

    const payload = {
      plano,
      metodo,
      turnstileToken,
      senha,
      ...(cupom && { cupom }),
      cliente: {
        nome: cliente.nome.trim(),
        email: cliente.email.trim(),
        cpf: cliente.cpf.replace(/\D/g, ""),
        whatsapp: cliente.whatsapp.replace(/\D/g, ""),
        cnpj: cliente.cnpj ? cliente.cnpj.replace(/\D/g, "") : "",
        endereco: {
          cep: cliente.cep.replace(/\D/g, ""),
          numero: cliente.numero.trim()
        }
      },
      // titular e cpfTitular vão junto para que o body do n8n use os dados
      // digitados no cartão, e não os dados do cadastro.
      ...(metodo === 'cartao' && { cardToken, titular, cpfTitular, idempotencyKey: obterChave() })
    };

    const response = await fetch(URL_CHECKOUT_PROXY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    return await lerRespostaPagamento(metodo, response);
  } catch (error: any) {
    return {
      sucesso: false,
      mensagem: error?.message || "Não foi possível falar com o servidor de pagamento."
    };
  }
}

export interface PagarAssinaturaParams {
  plano: PlanoId;
  metodo: 'cartao' | 'pix';
  cartao?: CartaoData;
  turnstileToken?: string;
}

/**
 * Pagamento pela área do cliente (tela "Minha assinatura"): o cliente já está logado, então o
 * cadastro vem do banco, no servidor (/api/assinatura/pagar). Só vão plano, forma e cartão.
 */
export async function pagarAssinatura({ plano, metodo, cartao, turnstileToken }: PagarAssinaturaParams): Promise<CheckoutResult> {
  try {
    let cartaoPayload = {};
    if (metodo === 'cartao') {
      if (!cartao) throw new Error("Preencha os dados do cartão.");
      cartaoPayload = {
        cardToken: await encryptCardData(cartao),
        titular: normalizarTitular(cartao.nome),
        cpfTitular: cartao.cpf.replace(/\D/g, ""),
        idempotencyKey: obterChave(),
      };
    }

    const response = await fetch("/api/assinatura/pagar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plano, metodo, turnstileToken, ...cartaoPayload })
    });

    return await lerRespostaPagamento(metodo, response);
  } catch (error) {
    return {
      sucesso: false,
      mensagem: (error instanceof Error && error.message) || "Não foi possível falar com o servidor de pagamento."
    };
  }
}

/** Interpreta a resposta do checkout (n8n, via /api/checkout ou /api/assinatura/pagar). */
async function lerRespostaPagamento(metodo: 'cartao' | 'pix', response: Response): Promise<CheckoutResult> {
  {
    const data = primeiroItem(await response.json());

    if (!response.ok) {
      return {
        sucesso: false,
        codigo: data?.codigo,
        mensagem: data?.mensagem || "Não foi possível concluir o pagamento. Tente novamente."
      };
    }

    // --- PIX ---
    if (metodo === 'pix') {
      // Cadastro duplicado (e-mail/CPF/WhatsApp) é rejeitado antes de gerar o Pix.
      if (data?.sucesso === false) {
        return {
          sucesso: false,
          codigo: data?.codigo,
          mensagem: data?.mensagem || "Não foi possível concluir o cadastro. Tente novamente."
        };
      }

      const orderId: string = data?.id || '';
      // A Efí (via n8n) não devolve mais a imagem pronta do QR Code (não há
      // "imagemQrcode"): o endpoint de recorrência (/v2/rec) só retorna o
      // copia-e-cola. A imagem agora é gerada no cliente, a partir dele.
      const copiaECola: string = data?.pixCopiaECola || '';
      // idRec é obrigatório (fora do modo de teste): sem ele o n8n não consegue
      // consultar /v2/rec/:idRec e checar se o cliente rejeitou/cancelou a recorrência.
      const idRec: string = data?.idRec || '';

      if (!copiaECola || !orderId || (EXIGIR_ID_REC && !idRec)) {
        return {
          sucesso: false,
          mensagem: "O Pix não pôde ser gerado. Tente novamente em instantes."
        };
      }

      return {
        sucesso: true,
        pixData: {
          orderId,
          copiaECola,
          idRec,
          expiraEm: data?.expiraEm || null
        }
      };
    }

    // --- CARTÃO ---
    // O n8n devolve { sucesso, status, mensagem, orderId, chargeId }.
    const status = String(data?.status || '').toUpperCase();

    if (status === 'IN_ANALYSIS') {
      return {
        sucesso: true,
        cardStatus: 'analise',
        mensagem: data?.mensagem || 'Estamos confirmando seu pagamento.'
      };
    }

    if (data?.sucesso !== true) {
      renovarChave();          // ← recusado: próxima é cobrança nova
      return {
        sucesso: false,
        codigo: data?.codigo,
        cardStatus: 'recusado',
        mensagem: data?.mensagem || 'Pagamento não autorizado. Tente outro cartão.'
      };
    }

    renovarChave();            // ← aprovado: encerrou, não reaproveitar
    return { sucesso: true, cardStatus: 'aprovado' };
  }
}

// --- CONSULTA DE STATUS ---

/**
 * Consulta única. Serve para Pix e para cartão em análise.
 * `idRec` só existe para Pix (recorrência Efí) — o n8n usa para checar se o
 * cliente rejeitou/cancelou a recorrência em paralelo à cobrança do ciclo atual.
 */
export async function consultarStatus(orderId: string, idRec: string | null = null): Promise<StatusPedido> {
  if (!orderId) return { pago: false, status: 'NOT_FOUND' };

  try {
    const params = new URLSearchParams({ id: orderId });
    if (idRec) params.set('idRec', idRec);

    const response = await fetch(`${URL_STATUS}?${params.toString()}`);
    if (!response.ok) return { pago: false, status: 'ERRO' };

    const data = primeiroItem(await response.json());
    // O n8n (Efí) não devolve um booleano "pago" — só a string de status
    // ('pendente' | 'aprovado' | 'rejeitado'). "pago" é derivado daqui.
    const status = String(data?.status || 'pendente').toLowerCase();
    return { pago: status === 'aprovado', status };
  } catch {
    return { pago: false, status: 'ERRO' };
  }
}

/** Mantido por compatibilidade com o código que já usa esta função. */
export async function checarStatusPix(orderId: string): Promise<boolean> {
  return (await consultarStatus(orderId)).pago;
}

/** Resultado final do polling: pago, rejeitado explicitamente pela Efí, ou expirado sem resposta. */
export type ResultadoEspera = 'pago' | 'rejeitado' | 'expirado';

/**
 * Faz polling até o pagamento cair, ser rejeitado ou o tempo acabar.
 * Devolve uma função de cancelamento para você chamar no cleanup do componente.
 */
export function aguardarPagamento(
  orderId: string,
  opcoes: {
    /** Id da recorrência na Efí — repassado a cada consulta para o n8n checar rejeição/cancelamento. */
    idRec?: string | null;
    /** Fixo (ms) ou função do tempo decorrido (ms) para um polling com backoff. */
    intervaloMs?: number | ((decorridoMs: number) => number);
    limiteMs?: number;
    onTick?: (status: StatusPedido) => void;
  } = {}
): { promessa: Promise<ResultadoEspera>; cancelar: () => void } {
  const intervaloOpcao = opcoes.intervaloMs;
  const calcularIntervalo: (decorridoMs: number) => number = typeof intervaloOpcao === 'function'
    ? intervaloOpcao
    : () => intervaloOpcao ?? 3000;
  const limite = opcoes.limiteMs ?? 5 * 60 * 1000;
  const idRec = EXIGIR_ID_REC ? (opcoes.idRec ?? null) : null;

  let cancelado = false;
  const cancelar = () => { cancelado = true; };

  const promessa = (async (): Promise<ResultadoEspera> => {
    const inicio = Date.now();
    const fim = inicio + limite;

    while (!cancelado && Date.now() < fim) {
      const status = await consultarStatus(orderId, idRec);
      opcoes.onTick?.(status);
      if (status.pago) return 'pago';
      if (status.status === 'rejeitado') return 'rejeitado';
      await new Promise(res => setTimeout(res, calcularIntervalo(Date.now() - inicio)));
    }

    return 'expirado';
  })();

  return { promessa, cancelar };
}