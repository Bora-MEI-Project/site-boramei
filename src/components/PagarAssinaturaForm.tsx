"use client";

import { useEffect, useRef, useState } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { pagarAssinatura, aguardarPagamento, PAGAMENTOS_SANDBOX } from "@/lib/pagamentos";
import { gerarQrCodeDataUrl } from "@/lib/qrcode";
import { isPlanoId, type PlanoId } from "@/lib/planos";

// Mesma chave do checkout (src/components/CheckoutForm.tsx).
const TURNSTILE_SITE_KEY = PAGAMENTOS_SANDBOX
  ? "1x00000000000000000000AA"
  : process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "0x4AAAAAAD8KKEZx5RbTtcS4";

const PIX_EXPIRACAO_PADRAO_SEGUNDOS = 20 * 60;

function segundosAteExpirar(expiraEm: string | null): number {
  if (!expiraEm) return PIX_EXPIRACAO_PADRAO_SEGUNDOS;
  const alvo = new Date(expiraEm).getTime();
  if (Number.isNaN(alvo)) return PIX_EXPIRACAO_PADRAO_SEGUNDOS;
  return Math.max(0, Math.round((alvo - Date.now()) / 1000));
}

function intervaloPixMs(decorridoMs: number): number {
  const minutos = decorridoMs / 60000;
  if (minutos < 3) return 3000;
  if (minutos < 5) return 5000;
  if (minutos < 15) return 10000;
  return 20000;
}

const formatarCpf = (raw: string) => {
  let v = raw.replace(/\D/g, "").slice(0, 11);
  if (v.length > 9) v = v.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  else if (v.length > 6) v = v.replace(/(\d{3})(\d{3})(\d{1,3})/, "$1.$2.$3");
  else if (v.length > 3) v = v.replace(/(\d{3})(\d{1,3})/, "$1.$2");
  return v;
};

interface PlanoOpcao {
  id: string;
  nome: string;
  preco: string;
}

interface Props {
  planoInicial: PlanoId;
  planos: PlanoOpcao[];
}

const campo = "w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-brand-purple focus:ring-2 focus:ring-brand-purple";

/** Pagamento da assinatura pela área do cliente: escolhe o plano e paga no Pix ou no cartão. */
export default function PagarAssinaturaForm({ planoInicial, planos }: Props) {
  const [plano, setPlano] = useState<PlanoId>(planoInicial);
  const [metodo, setMetodo] = useState<"cartao" | "pix">("pix");
  const [cardName, setCardName] = useState("");
  const [cardCpf, setCardCpf] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");

  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [confirmado, setConfirmado] = useState(false);
  const [analise, setAnalise] = useState(false);
  const [pix, setPix] = useState<{ orderId: string; copiaECola: string; idRec: string; expiraEm: string | null } | null>(null);
  const [qr, setQr] = useState<{ copiaECola: string; imagem: string | null } | null>(null);
  const [copiado, setCopiado] = useState(false);

  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined);

  const precoPlano = planos.find((p) => p.id === plano)?.preco.replace(".", ",") ?? "";

  // Espera o Pix ser pago (mesmo polling do checkout).
  useEffect(() => {
    if (!pix?.orderId) return;
    let ignorar = false;
    const { promessa, cancelar } = aguardarPagamento(pix.orderId, {
      idRec: pix.idRec,
      intervaloMs: intervaloPixMs,
      limiteMs: segundosAteExpirar(pix.expiraEm) * 1000,
    });
    promessa.then((r) => {
      if (ignorar) return;
      if (r === "pago") setConfirmado(true);
      else {
        setPix(null);
        setErro(r === "rejeitado" ? "O pagamento Pix foi rejeitado. Gere um novo código." : "O código Pix expirou. Gere um novo código.");
      }
    });
    return () => { ignorar = true; cancelar(); };
  }, [pix]);

  useEffect(() => {
    const copiaECola = pix?.copiaECola;
    if (!copiaECola) return;
    let ignorar = false;
    gerarQrCodeDataUrl(copiaECola)
      .then((img) => { if (!ignorar) setQr({ copiaECola, imagem: img }); })
      .catch(() => { if (!ignorar) setQr({ copiaECola, imagem: null }); });
    return () => { ignorar = true; };
  }, [pix?.copiaECola]);

  const qrImagem = pix && qr?.copiaECola === pix.copiaECola ? qr.imagem : null;

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!turnstileToken) {
      setErro("Aguarde a verificação anti-robô abaixo e tente de novo.");
      return;
    }
    if (metodo === "cartao") {
      if (cardCpf.replace(/\D/g, "").length !== 11) return setErro("Informe o CPF do titular do cartão, com 11 dígitos.");
      if (cardNumber.replace(/\D/g, "").length < 16) return setErro("Número do cartão incompleto.");
      if (expiry.replace(/\D/g, "").length < 4) return setErro("Informe a validade no formato MM/AA.");
      if (cvv.length < 3) return setErro("Informe o CVV do cartão.");
    }

    setCarregando(true);
    setErro(null);
    const r = await pagarAssinatura({
      plano,
      metodo,
      turnstileToken,
      cartao: metodo === "cartao" ? { nome: cardName, cpf: cardCpf, numero: cardNumber, validade: expiry, cvv } : undefined,
    });
    setCarregando(false);

    if (!r.sucesso) {
      turnstileRef.current?.reset();
      setTurnstileToken(null);
      setErro(r.mensagem || "Não foi possível concluir o pagamento. Tente novamente.");
      return;
    }
    if (r.pixData) setPix(r.pixData);
    else if (r.cardStatus === "analise") setAnalise(true);
    else setConfirmado(true);
  };

  if (confirmado) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center">
        <span className="text-5xl">✅</span>
        <h2 className="text-xl font-bold">Pagamento confirmado!</h2>
        <p className="text-sm text-gray-600">Seu plano está ativo. O BoraMEI já está liberado no site e no WhatsApp.</p>
        <button
          type="button"
          onClick={() => window.location.assign("/user")}
          className="w-full cursor-pointer rounded-xl bg-brand-purple py-3 font-bold text-white transition active:scale-95"
        >
          Ir para o painel
        </button>
      </div>
    );
  }

  if (analise) {
    return (
      <div className="flex flex-col items-center gap-4 py-10 text-center">
        <span className="text-5xl">⏳</span>
        <h2 className="text-xl font-bold">Pagamento em análise</h2>
        <p className="text-sm text-gray-600">Assim que o cartão for aprovado, seu acesso é liberado e você recebe o aviso pelo WhatsApp. Não precisa tentar de novo.</p>
      </div>
    );
  }

  if (pix) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <h2 className="text-xl font-bold">Pague o Pix para liberar</h2>
        <p className="text-sm text-gray-600">Escaneie o QR Code no app do seu banco ou use o copia e cola. Ao pagar, você também autoriza o Pix Automático das próximas mensalidades.</p>
        {qrImagem ? (
          <img src={qrImagem} alt="QR Code Pix" className="h-60 w-60 rounded-xl border-2 border-brand-purple p-2" />
        ) : (
          <div className="flex h-60 w-60 items-center justify-center rounded-xl border-2 border-brand-purple text-sm text-gray-400">Gerando QR Code...</div>
        )}
        <input readOnly value={pix.copiaECola} className="w-full rounded-xl border border-gray-300 bg-brand-bgLight px-4 py-3 text-xs text-gray-600" />
        <button
          type="button"
          onClick={() => { navigator.clipboard.writeText(pix.copiaECola); setCopiado(true); }}
          className="w-full cursor-pointer rounded-lg bg-gray-100 py-2 text-sm font-bold text-gray-700 transition hover:bg-gray-200 active:scale-95"
        >
          {copiado ? "Copiado ✓" : "📋 Copiar código"}
        </button>
        <p className="animate-pulse text-xs font-semibold text-brand-green">Aguardando a confirmação do pagamento...</p>
        <button type="button" onClick={() => setPix(null)} className="cursor-pointer text-sm text-gray-500 underline active:scale-95">
          Voltar
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-5">
      <div>
        <h2 className="font-semibold">Ativar plano</h2>
        <p className="mt-1 text-sm text-gray-500">Escolha o plano e a forma de pagamento. A primeira mensalidade é cobrada hoje.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {planos.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => isPlanoId(p.id) && setPlano(p.id)}
            className={`cursor-pointer rounded-xl border-2 p-4 text-left transition active:scale-95 ${
              plano === p.id ? "border-brand-purple bg-brand-purple/10" : "border-gray-200 hover:border-gray-300"
            }`}
          >
            <p className="font-bold">Plano {p.nome}</p>
            <p className="text-sm text-gray-600">R$ {p.preco.replace(".", ",")}/mês</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {(["pix", "cartao"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMetodo(m)}
            className={`cursor-pointer rounded-xl border-2 py-3 text-sm font-bold transition active:scale-95 ${
              metodo === m ? "border-brand-purple bg-brand-purple/10 text-brand-purple" : "border-gray-200 text-gray-400 hover:border-gray-300"
            }`}
          >
            {m === "pix" ? "🔸 Pix" : "💳 Cartão de crédito"}
          </button>
        ))}
      </div>

      {metodo === "cartao" ? (
        <div className="space-y-3">
          <input className={campo} placeholder="Nome impresso no cartão" value={cardName} onChange={(e) => setCardName(e.target.value)} required disabled={carregando} />
          <input className={campo} placeholder="CPF do titular" value={cardCpf} onChange={(e) => setCardCpf(formatarCpf(e.target.value))} required disabled={carregando} />
          <input
            className={campo}
            placeholder="Número do cartão"
            inputMode="numeric"
            value={cardNumber}
            onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 16).replace(/(\d{4})(?=\d)/g, "$1 "))}
            required
            disabled={carregando}
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              className={campo}
              placeholder="MM/AA"
              inputMode="numeric"
              value={expiry}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 4);
                setExpiry(v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}` : v);
              }}
              required
              disabled={carregando}
            />
            <input className={campo} placeholder="CVV" inputMode="numeric" value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))} required disabled={carregando} />
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-gray-200 bg-brand-bgLight p-4 text-sm text-gray-600">
          ⚡ O QR Code do Pix aparece ao clicar no botão. Pagando, o acesso volta na hora e as próximas mensalidades passam a ser debitadas pelo Pix Automático.
        </p>
      )}

      {erro && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">⚠️ {erro}</p>}

      <div className="flex justify-center">
        <Turnstile
          ref={turnstileRef}
          siteKey={TURNSTILE_SITE_KEY}
          onSuccess={setTurnstileToken}
          onExpire={() => setTurnstileToken(null)}
          onError={() => setTurnstileToken(null)}
        />
      </div>

      <button
        type="submit"
        disabled={carregando}
        className="w-full cursor-pointer rounded-xl bg-brand-purple py-4 font-bold text-white shadow-lg shadow-purple-200 transition hover:bg-opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:bg-gray-300"
      >
        {carregando ? "Processando..." : `Pagar R$ ${precoPlano}`}
      </button>
      <p className="text-center text-xs text-gray-500">Mensalidade de R$ {precoPlano}, com renovação automática. Cancele quando quiser.</p>
    </form>
  );
}
