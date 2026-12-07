import crypto from 'node:crypto';

// ─────────────────────────────────────────────────────────────
// Cifra o certificado no Infisical KMS no MESMO formato do n8n (nó "Cifrar
// Certificado" que existia no workflow BoraMEI - API NFS-e), porque é o
// "Decifrar Certificado" de lá que abre o certificado na hora de emitir nota:
//   - senha: base64(utf8) → encrypt direto no KMS
//   - pfx: envelope — dataKey aleatória de 32 bytes, AES-256-GCM (IV 12 bytes)
//     sobre o TEXTO base64 do pfx; a dataKey vai cifrada no KMS; pacote:
//     [1 byte versão=1][4 bytes BE tamanho][dataKeyCifrada][12 iv][16 authTag][pfx cifrado] → base64
// Envs: INFISICAL_URL, INFISICAL_CLIENT_ID, INFISICAL_CLIENT_SECRET, INFISICAL_KMS_KEY_ID.
// ─────────────────────────────────────────────────────────────

export class ErroKms extends Error {}

function config() {
  const url = process.env.INFISICAL_URL?.replace(/\/$/, '');
  const clientId = process.env.INFISICAL_CLIENT_ID;
  const clientSecret = process.env.INFISICAL_CLIENT_SECRET;
  const keyId = process.env.INFISICAL_KMS_KEY_ID;
  if (!url || !clientId || !clientSecret || !keyId) throw new ErroKms('envs do Infisical não configuradas');
  return { url, clientId, clientSecret, keyId };
}

async function postJson<T>(url: string, body: unknown, token?: string): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    const motivo =
      res.status === 401 ? 'client id/secret incorretos'
      : res.status === 403 ? 'sem permissão (IP fora da allowlist ou identidade sem acesso à chave)'
      : res.status === 404 ? 'URL ou chave não encontrada'
      : `HTTP ${res.status}`;
    throw new ErroKms(`Infisical: ${motivo}`);
  }
  return (await res.json()) as T;
}

export interface CertificadoCifrado {
  pfxCifrado: string;
  senhaCifrada: string;
  kmsKeyId: string;
}

export async function cifrarCertificado(pfx: Buffer, senha: string): Promise<CertificadoCifrado> {
  const cfg = config();
  const { accessToken } = await postJson<{ accessToken: string }>(`${cfg.url}/api/v1/auth/universal-auth/login`, {
    clientId: cfg.clientId,
    clientSecret: cfg.clientSecret,
  });
  const cifrar = async (textoBase64: string): Promise<string> =>
    (await postJson<{ ciphertext: string }>(`${cfg.url}/api/v1/kms/keys/${cfg.keyId}/encrypt`, { plaintext: textoBase64 }, accessToken))
      .ciphertext;

  const senhaCifrada = await cifrar(Buffer.from(senha, 'utf8').toString('base64'));

  const pfxBase64 = pfx.toString('base64');
  const dataKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, iv);
  const corpo = Buffer.concat([cipher.update(pfxBase64, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const dataKeyCifrada = Buffer.from(await cifrar(dataKey.toString('base64')), 'utf8');
  dataKey.fill(0);

  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32BE(dataKeyCifrada.length, 0);
  const pacote = Buffer.concat([Buffer.from([1]), tamanho, dataKeyCifrada, iv, authTag, corpo]);

  return { pfxCifrado: pacote.toString('base64'), senhaCifrada, kmsKeyId: cfg.keyId };
}
