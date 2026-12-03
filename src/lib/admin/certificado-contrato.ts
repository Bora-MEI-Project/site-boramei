// ─────────────────────────────────────────────────────────────
// Contrato da importação do certificado digital A1 pelo admin.
// Front: src/components/admin/ImportarCertificado.tsx
// Back:  POST /api/admin/usuarios/[id]/certificado (a fazer)
//
// Este arquivo só tem tipos e constantes — pode ser importado tanto pelo
// componente de cliente quanto pela rota. Não importe nada de servidor aqui.
//
// ── Requisição ──────────────────────────────────────────────
// POST /api/admin/usuarios/{id}/certificado
// Content-Type: multipart/form-data (o navegador monta; não defina à mão)
//   arquivo  File    o .pfx/.p12 (até LIMITE_CERTIFICADO_BYTES)
//   senha    string  senha do certificado
// Header extra: "X-BoraMEI-Acao: importar-certificado" (ver segurança, item 2)
//
// ── Resposta ────────────────────────────────────────────────
// 201 → RespostaImportacaoOk
// 4xx/5xx → RespostaImportacaoErro, com `codigo` de CodigoErroCertificado
// 401 sem sessão (o front manda para /login), 403 não é admin.
//
// ── O que o back precisa garantir (checklist de segurança) ──
// 1. exigir sessão + isAdmin() (como /api/admin/categorias) antes de ler o corpo.
// 2. checar o header Origin (= domínio do site) e o X-BoraMEI-Acao: a sessão
//    é cookie, então isso barra um POST forjado vindo de outro site (CSRF).
// 3. recusar corpo acima de LIMITE_CERTIFICADO_BYTES antes de processar.
// 4. abrir o PKCS#12 com a senha no servidor (ex.: node-forge), extrair
//    titular, CNPJ (OID 2.16.76.1.3.3 do ICP-Brasil, ou o fim do CN
//    "NOME:CNPJ"), emissor, validade — e recusar se:
//      - senha errada                         → senha_incorreta
//      - não é PKCS#12 / sem chave privada    → arquivo_invalido
//      - validade já acabou                   → certificado_vencido
//      - não achou CNPJ (ex.: e-CPF)          → certificado_sem_cnpj
//      - usuário sem CNPJ no cadastro         → usuario_sem_cnpj
//      - CNPJ ≠ usuarios.cnpj                 → cnpj_divergente (o Emissor
//        Nacional recusaria toda nota com E0718)
// 5. cifrar no MESMO formato do n8n ("Cifrar Certificado" no workflow
//    BoraMEI - API NFS-e), senão o "Decifrar Certificado" não abre:
//      - senha: base64(utf8) → Infisical KMS encrypt direto
//      - pfx:   envelope — dataKey aleatória 32 bytes, AES-256-GCM, IV 12
//        bytes, sobre o TEXTO base64 do pfx; dataKey cifrada no KMS;
//        pacote [1 byte versão=1][4 bytes BE tamanho][dataKeyCifrada]
//        [12 iv][16 authTag][pfx cifrado] → base64
// 6. numa transação: marcar os certificados 'ativo' do usuário como
//    'substituido' ANTES do INSERT (o índice único idx_certificados_um_ativo
//    só permite um 'ativo' por usuário; 'substituido' já é aceito pelo CHECK
//    de status) e inserir o novo como 'ativo', com valido_de/valido_ate
//    reais e kms_key_id. Levar o prox_ndps do certificado anterior (é o
//    número da próxima DPS — se voltar para 1, o Emissor recusa por DPS
//    repetida).
// 7. nunca logar nem devolver o arquivo, a senha ou o pfx decifrado; zerar
//    os buffers depois de usar. A resposta só leva os dados públicos do
//    certificado (RespostaImportacaoOk).
// 8. limitar tentativas (ex.: 5 por 15 min por admin) → limite_tentativas.
//    Dá para reaproveitar a tabela de rate limit do login (migration 0003).
// ─────────────────────────────────────────────────────────────

/** 100 KB. Um A1 costuma ter de 3 a 10 KB; qualquer coisa muito maior não é certificado. */
export const LIMITE_CERTIFICADO_BYTES = 100 * 1024;

export const EXTENSOES_CERTIFICADO = [".pfx", ".p12"] as const;

export const HEADER_ACAO_CERTIFICADO = { "X-BoraMEI-Acao": "importar-certificado" } as const;

export const rotaImportarCertificado = (usuarioId: number): string =>
  `/api/admin/usuarios/${usuarioId}/certificado`;

/** Dados públicos do certificado — o que o back devolve depois de gravar. */
export interface CertificadoImportado {
  id: number;
  /** Razão social / nome do titular, como está no certificado. */
  titular: string;
  /** Só dígitos, 14. */
  cnpj: string;
  /** Nome da AC emissora (ex.: "AC SOLUTI Multipla v5"). */
  emissor: string | null;
  /** "YYYY-MM-DD" */
  validoDe: string;
  /** "YYYY-MM-DD" */
  validoAte: string;
  /** id do certificado que deixou de ser o ativo, se havia um. */
  substituiuId: number | null;
}

export interface RespostaImportacaoOk {
  certificado: CertificadoImportado;
}

export type CodigoErroCertificado =
  | "arquivo_ausente"
  | "arquivo_grande"
  | "arquivo_invalido"
  | "senha_ausente"
  | "senha_incorreta"
  | "certificado_vencido"
  | "certificado_sem_cnpj"
  | "usuario_sem_cnpj"
  | "cnpj_divergente"
  | "usuario_nao_encontrado"
  | "limite_tentativas"
  | "erro_kms"
  | "erro_interno";

export interface RespostaImportacaoErro {
  codigo: CodigoErroCertificado;
  /** Texto opcional do back; o front tem a sua própria mensagem para cada código. */
  mensagem?: string;
  /** Só em cnpj_divergente: o CNPJ que veio no certificado (só dígitos). */
  cnpjCertificado?: string;
  /** Só em certificado_vencido: "YYYY-MM-DD". */
  validoAte?: string;
}
