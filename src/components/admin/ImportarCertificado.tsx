"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileKey2,
  KeyRound,
  Loader2,
  Lock,
  Upload,
  X,
} from "lucide-react";
import { formatarCnpj, formatarDataIso } from "@/lib/admin/formatar";
import {
  EXTENSOES_CERTIFICADO,
  HEADER_ACAO_CERTIFICADO,
  LIMITE_CERTIFICADO_BYTES,
  rotaImportarCertificado,
  type CertificadoImportado,
  type CodigoErroCertificado,
  type RespostaImportacaoErro,
  type RespostaImportacaoOk,
} from "@/lib/admin/certificado-contrato";

// ─────────────────────────────────────────────────────────────
// Importação do certificado A1 de um usuário, na ficha do admin
// (/admin/usuarios/[id]). Contrato com o back em
// src/lib/admin/certificado-contrato.ts.
//
// Cuidados do lado do navegador:
//   - o arquivo e a senha só vivem no estado deste componente: nada vai para
//     localStorage, URL, console ou cache; a senha é apagada depois de cada
//     envio e o arquivo depois do sucesso;
//   - o envio é same-origin, sem cache, com o header de ação que o back
//     confere (CSRF);
//   - a checagem de extensão/tamanho/formato aqui é só para avisar cedo —
//     quem decide é o servidor, que abre o certificado com a senha.
// ─────────────────────────────────────────────────────────────

export interface CertificadoAtual {
  status: string | null;
  /** "YYYY-MM-DD" */
  validoAte: string | null;
  /** já formatado, "DD/MM/YYYY HH:MM" */
  enviadoEm: string | null;
}

interface Props {
  usuarioId: number;
  cnpjUsuario: string | null;
  atual: CertificadoAtual | null;
}

type Falha = { codigo: CodigoErroCertificado | "sem_conexao" | "acesso_negado"; detalhe?: RespostaImportacaoErro };

const TEMPO_LIMITE_MS = 60_000;
const AVISO_VENCIMENTO_DIAS = 30;

/** Hoje em Brasília ("YYYY-MM-DD"), igual no servidor e no navegador — evita diferença de hidratação pelo fuso. */
function hojeBrasilia(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

function diasAte(iso: string): number {
  const utc = (d: string) => {
    const [a, m, dia] = d.split("-").map(Number);
    return Date.UTC(a, m - 1, dia);
  };
  return Math.round((utc(iso) - utc(hojeBrasilia())) / 86_400_000);
}

function formatarBytes(n: number): string {
  return n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1).replace(".", ",")} KB`;
}

function mensagemDaFalha({ codigo, detalhe }: Falha, cnpjUsuario: string | null): string {
  switch (codigo) {
    case "arquivo_ausente":
      return "Escolha o arquivo do certificado (.pfx ou .p12).";
    case "arquivo_grande":
      return `Esse arquivo é grande demais para ser um certificado A1 (máximo ${formatarBytes(LIMITE_CERTIFICADO_BYTES)}).`;
    case "arquivo_invalido":
      return "Esse arquivo não é um certificado A1 válido. Peça ao cliente o arquivo .pfx ou .p12 exportado com a chave privada.";
    case "senha_ausente":
      return "Digite a senha do certificado.";
    case "senha_incorreta":
      return "Senha incorreta. Confira com o cliente — maiúsculas e minúsculas fazem diferença.";
    case "certificado_vencido":
      return detalhe?.validoAte
        ? `Esse certificado venceu em ${formatarDataIso(detalhe.validoAte)}. O cliente precisa renovar com a certificadora.`
        : "Esse certificado está vencido. O cliente precisa renovar com a certificadora.";
    case "certificado_sem_cnpj":
      return "Não encontrei um CNPJ nesse certificado — parece ser um e-CPF. Para emitir nota do MEI precisa ser o e-CNPJ A1.";
    case "usuario_sem_cnpj":
      return "Esse usuário não tem CNPJ no cadastro. Preencha o CNPJ antes de importar o certificado.";
    case "cnpj_divergente":
      return `O certificado é do CNPJ ${formatarCnpj(detalhe?.cnpjCertificado ?? null) ?? "diferente"}, mas o cadastro está com ${
        formatarCnpj(cnpjUsuario) ?? "outro CNPJ"
      }. O Emissor Nacional recusaria as notas (E0718).`;
    case "usuario_nao_encontrado":
      return "Usuário não encontrado. Recarregue a página.";
    case "limite_tentativas":
      return "Muitas tentativas seguidas. Espere alguns minutos e tente de novo.";
    case "erro_kms":
      return "Não consegui cifrar o certificado agora (serviço de chaves indisponível). Nada foi salvo — tente de novo em alguns minutos.";
    case "acesso_negado":
      return "Acesso negado.";
    case "sem_conexao":
      return "Não consegui falar com o servidor. Confira a internet e tente de novo — nada foi salvo.";
    case "erro_interno":
    default:
      return detalhe?.mensagem || "Algo deu errado do nosso lado. Nada foi salvo — tente de novo.";
  }
}

/** Checagem rápida antes de enviar. PKCS#12 é DER: o primeiro byte é 0x30 (SEQUENCE). */
async function validarArquivoLocal(arquivo: File): Promise<CodigoErroCertificado | null> {
  const nome = arquivo.name.toLowerCase();
  if (!EXTENSOES_CERTIFICADO.some((ext) => nome.endsWith(ext))) return "arquivo_invalido";
  if (arquivo.size === 0) return "arquivo_invalido";
  if (arquivo.size > LIMITE_CERTIFICADO_BYTES) return "arquivo_grande";
  const primeiro = new Uint8Array(await arquivo.slice(0, 1).arrayBuffer())[0];
  return primeiro === 0x30 ? null : "arquivo_invalido";
}

export default function ImportarCertificado({ usuarioId, cnpjUsuario, atual }: Props) {
  const router = useRouter();
  const ids = { arquivo: useId(), senha: useId(), ciente: useId() };
  const senhaRef = useRef<HTMLInputElement>(null);
  const inputArquivoRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const temAtivo = atual?.status === "ativo";
  const [aberto, setAberto] = useState(!temAtivo);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [ciente, setCiente] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState<Falha | null>(null);
  const [importado, setImportado] = useState<CertificadoImportado | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const semCnpj = !cnpjUsuario;

  const escolherArquivo = async (f: File | null | undefined): Promise<void> => {
    setFalha(null);
    if (!f) return;
    const erro = await validarArquivoLocal(f);
    if (erro) {
      setArquivo(null);
      setFalha({ codigo: erro });
      if (inputArquivoRef.current) inputArquivoRef.current.value = "";
      return;
    }
    setArquivo(f);
    senhaRef.current?.focus();
  };

  const limparArquivo = (): void => {
    setArquivo(null);
    if (inputArquivoRef.current) inputArquivoRef.current.value = "";
  };

  const fechar = (): void => {
    limparArquivo();
    setSenha("");
    setMostrarSenha(false);
    setCiente(false);
    setFalha(null);
    setAberto(false);
  };

  const enviar = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (enviando) return;
    if (!arquivo) return setFalha({ codigo: "arquivo_ausente" });
    if (!senha) {
      setFalha({ codigo: "senha_ausente" });
      senhaRef.current?.focus();
      return;
    }

    const corpo = new FormData();
    corpo.append("arquivo", arquivo, arquivo.name);
    corpo.append("senha", senha);
    // a senha sai do estado assim que entra no corpo da requisição
    setSenha("");
    setMostrarSenha(false);

    const controle = new AbortController();
    abortRef.current = controle;
    const limite = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
    setEnviando(true);
    setFalha(null);

    try {
      const res = await fetch(rotaImportarCertificado(usuarioId), {
        method: "POST",
        body: corpo,
        headers: HEADER_ACAO_CERTIFICADO,
        credentials: "same-origin",
        cache: "no-store",
        signal: controle.signal,
      });

      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (res.status === 403) {
        setFalha({ codigo: "acesso_negado" });
        return;
      }

      const dados: unknown = await res.json().catch(() => null);

      if (res.ok && dados && typeof dados === "object" && "certificado" in dados) {
        setImportado((dados as RespostaImportacaoOk).certificado);
        limparArquivo();
        setCiente(false);
        setAberto(false);
        router.refresh();
        return;
      }

      const erro = dados && typeof dados === "object" && "codigo" in dados ? (dados as RespostaImportacaoErro) : undefined;
      setFalha({ codigo: erro?.codigo ?? "erro_interno", detalhe: erro });
      if (erro?.codigo === "senha_incorreta") senhaRef.current?.focus();
    } catch {
      // queda de rede ou tempo limite (o abort do desmonte também cai aqui, sem efeito)
      setFalha({ codigo: "sem_conexao" });
    } finally {
      clearTimeout(limite);
      if (abortRef.current === controle) abortRef.current = null;
      setEnviando(false);
    }
  };

  const podeEnviar = Boolean(arquivo && senha && (!temAtivo || ciente) && !enviando && !semCnpj);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <KeyRound className="h-4 w-4 text-brand-purple" />
          Certificado digital
        </h2>
        {!aberto && (
          <button
            type="button"
            onClick={() => {
              setImportado(null);
              setAberto(true);
            }}
            disabled={semCnpj}
            className="flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 text-xs font-semibold text-[#111827] transition hover:border-brand-purple/40 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {temAtivo ? "Substituir certificado" : "Importar certificado"}
          </button>
        )}
      </div>

      <SituacaoAtual atual={atual} />

      {semCnpj && (
        <Aviso tom="amarelo" className="mt-4">
          Esse usuário não tem CNPJ no cadastro. O certificado precisa ser do CNPJ do MEI, então preencha o CNPJ antes de
          importar.
        </Aviso>
      )}

      {importado && <Resultado certificado={importado} />}

      {aberto && !semCnpj && (
        <form onSubmit={enviar} className="mt-5 space-y-4 border-t border-gray-100 pt-5" noValidate>
          <div>
            <label htmlFor={ids.arquivo} className="mb-1.5 block text-xs font-medium text-gray-600">
              Arquivo do certificado A1
            </label>
            {arquivo ? (
              <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5">
                <FileKey2 className="h-5 w-5 shrink-0 text-brand-purple" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{arquivo.name}</p>
                  <p className="text-xs text-gray-500">{formatarBytes(arquivo.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={limparArquivo}
                  disabled={enviando}
                  aria-label="Remover arquivo"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-200 active:scale-95 disabled:cursor-not-allowed"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label
                htmlFor={ids.arquivo}
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastando(true);
                }}
                onDragLeave={() => setArrastando(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastando(false);
                  void escolherArquivo(e.dataTransfer.files[0]);
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-6 text-center transition active:scale-[0.99] ${
                  arrastando ? "border-brand-purple bg-brand-purple/5" : "border-gray-200 hover:border-brand-purple/40"
                }`}
              >
                <Upload className="h-5 w-5 text-gray-400" />
                <span className="text-sm font-medium">Arraste o arquivo aqui ou clique para escolher</span>
                <span className="text-xs text-gray-500">.pfx ou .p12, até {formatarBytes(LIMITE_CERTIFICADO_BYTES)}</span>
              </label>
            )}
            <input
              ref={inputArquivoRef}
              id={ids.arquivo}
              type="file"
              accept=".pfx,.p12,application/x-pkcs12"
              className="sr-only"
              disabled={enviando}
              onChange={(e) => void escolherArquivo(e.target.files?.[0])}
            />
          </div>

          <div>
            <label htmlFor={ids.senha} className="mb-1.5 block text-xs font-medium text-gray-600">
              Senha do certificado
            </label>
            <div className="relative">
              <input
                ref={senhaRef}
                id={ids.senha}
                type={mostrarSenha ? "text" : "password"}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                disabled={enviando}
                autoComplete="new-password"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-1p-ignore
                data-lpignore="true"
                className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-3 pr-11 text-sm outline-none transition focus:border-brand-purple focus:ring-2 focus:ring-brand-purple/20 disabled:bg-gray-50"
              />
              <button
                type="button"
                onClick={() => setMostrarSenha((v) => !v)}
                aria-label={mostrarSenha ? "Esconder senha" : "Mostrar senha"}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition hover:text-gray-600 active:scale-95"
              >
                {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {temAtivo && (
            <label htmlFor={ids.ciente} className="flex cursor-pointer items-start gap-2.5 text-sm text-gray-600">
              <input
                id={ids.ciente}
                type="checkbox"
                checked={ciente}
                onChange={(e) => setCiente(e.target.checked)}
                disabled={enviando}
                className="mt-0.5 h-4 w-4 cursor-pointer accent-brand-purple"
              />
              O certificado atual deixa de ser usado nas próximas notas e o novo passa a valer na hora.
            </label>
          )}

          {falha && <Aviso tom="vermelho">{mensagemDaFalha(falha, cnpjUsuario)}</Aviso>}

          <p className="flex items-start gap-2 text-xs text-gray-500">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            O arquivo e a senha vão direto para o servidor por conexão segura, são cifrados antes de serem guardados e não
            ficam salvos neste navegador.
          </p>

          <div className="flex flex-wrap justify-end gap-2">
            {temAtivo && (
              <button
                type="button"
                onClick={fechar}
                disabled={enviando}
                className="h-10 cursor-pointer rounded-xl px-4 text-sm font-semibold text-gray-500 transition hover:bg-gray-100 active:scale-95 disabled:cursor-not-allowed"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              disabled={!podeEnviar}
              className="flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-purple px-4 text-sm font-semibold text-white transition hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {enviando ? "Validando..." : temAtivo ? "Validar e substituir" : "Validar e importar"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function SituacaoAtual({ atual }: { atual: CertificadoAtual | null }) {
  if (!atual?.status || !atual.validoAte) {
    return <p className="text-sm italic text-gray-400">Nenhum certificado importado.</p>;
  }

  const dias = diasAte(atual.validoAte);
  const ativo = atual.status === "ativo";
  const selo = !ativo
    ? { texto: atual.status, classe: "bg-gray-100 text-gray-600" }
    : dias < 0
      ? { texto: "Vencido", classe: "bg-red-50 text-red-600" }
      : dias <= AVISO_VENCIMENTO_DIAS
        ? { texto: dias === 0 ? "Vence hoje" : `Vence em ${dias} dia${dias === 1 ? "" : "s"}`, classe: "bg-amber-50 text-amber-700" }
        : { texto: "Válido", classe: "bg-brand-green/10 text-[#00814e]" };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${selo.classe}`}>
        {selo.texto}
      </span>
      <span className="text-sm">
        {dias < 0 ? "Venceu em" : "Válido até"} <strong className="font-semibold">{formatarDataIso(atual.validoAte)}</strong>
      </span>
      {atual.enviadoEm && <span className="text-xs text-gray-400">enviado em {atual.enviadoEm}</span>}
    </div>
  );
}

function Resultado({ certificado: c }: { certificado: CertificadoImportado }) {
  const dias = diasAte(c.validoAte);

  return (
    <div className="mt-4 rounded-xl border border-brand-green/30 bg-brand-green/5 p-4">
      <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-[#00814e]">
        <CheckCircle2 className="h-4 w-4" />
        {c.substituiuId ? "Certificado substituído" : "Certificado importado"}
      </p>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Item label="Titular" valor={c.titular} />
        <Item label="CNPJ" valor={formatarCnpj(c.cnpj) ?? c.cnpj} />
        <Item label="Validade" valor={`${formatarDataIso(c.validoDe)} a ${formatarDataIso(c.validoAte)}`} />
        <Item label="Certificadora" valor={c.emissor ?? "Não informada"} />
      </dl>
      {dias <= AVISO_VENCIMENTO_DIAS && (
        <Aviso tom="amarelo" className="mt-3">
          Esse certificado vence em {dias} dia{dias === 1 ? "" : "s"}. Avise o cliente para renovar antes, senão a emissão de
          notas para.
        </Aviso>
      )}
    </div>
  );
}

function Item({ label, valor }: { label: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="break-words font-medium">{valor}</dd>
    </div>
  );
}

function Aviso({
  tom,
  children,
  className = "",
}: {
  tom: "vermelho" | "amarelo";
  children: React.ReactNode;
  className?: string;
}) {
  const cores = tom === "vermelho" ? "border-red-200 bg-red-50 text-red-700" : "border-amber-200 bg-amber-50 text-amber-800";
  return (
    <div role={tom === "vermelho" ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${cores} ${className}`}>
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
