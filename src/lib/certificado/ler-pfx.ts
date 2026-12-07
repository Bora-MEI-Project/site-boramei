import forge from 'node-forge';
import type { CodigoErroCertificado } from '@/lib/admin/certificado-contrato';

// ─────────────────────────────────────────────────────────────
// Abre um certificado A1 (PKCS#12, .pfx/.p12) com a senha e extrai os dados
// públicos: titular, CNPJ, certificadora e validade. Só leitura — nada aqui
// assina ou verifica cadeia (para isso o certificado é usado pelo n8n).
// ─────────────────────────────────────────────────────────────

export class ErroCertificado extends Error {
  constructor(public codigo: CodigoErroCertificado, mensagem?: string) {
    super(mensagem ?? codigo);
  }
}

export interface DadosCertificado {
  titular: string;
  /** Só dígitos, 14. */
  cnpj: string;
  emissor: string | null;
  /** "YYYY-MM-DD" no horário de Brasília */
  validoDe: string;
  validoAte: string;
  /** Momento exato do fim da validade, para conferir se já venceu. */
  fimValidade: Date;
}

// OID do ICP-Brasil para o CNPJ do titular dentro do subjectAltName (otherName):
// 2.16.76.1.3.3, que em DER fica 06 05 60 4C 01 03 03.
const OID_CNPJ_DER = '\x06\x05\x60\x4c\x01\x03\x03';

const dataBrasilia = (d: Date): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);

function campo(dn: forge.pki.Certificate['subject'], nome: string): string | null {
  const valor = dn.getField(nome)?.value;
  return typeof valor === 'string' && valor.trim() ? valor.trim() : null;
}

/** CNPJ do titular: primeiro pelo OID do ICP-Brasil; senão pelo fim do CN ("NOME:12345678000199"). */
function extrairCnpj(cert: forge.pki.Certificate): string | null {
  const der = forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes();
  const pos = der.indexOf(OID_CNPJ_DER);
  if (pos >= 0) {
    const achado = der.slice(pos + OID_CNPJ_DER.length, pos + OID_CNPJ_DER.length + 40).match(/\d{14}/);
    if (achado) return achado[0];
  }
  const cn = campo(cert.subject, 'CN') ?? '';
  return cn.match(/:(\d{14})\s*$/)?.[1] ?? null;
}

/** Certificado do titular: o que tem a mesma localKeyId da chave privada; senão o primeiro que não é de AC. */
function certificadoDoTitular(p12: forge.pkcs12.Pkcs12Pfx): forge.pki.Certificate | null {
  const certs = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];
  const chaves = [
    ...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] ?? []),
    ...(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] ?? []),
  ];
  if (chaves.length === 0) throw new ErroCertificado('arquivo_invalido', 'o arquivo não tem a chave privada');

  const idChave = chaves[0].attributes?.localKeyId?.[0];
  const doTitular = idChave ? certs.find((b) => b.attributes?.localKeyId?.[0] === idChave) : undefined;
  if (doTitular?.cert) return doTitular.cert;

  const naoAc = certs.find((b) => {
    const bc = b.cert?.getExtension('basicConstraints') as { cA?: boolean } | undefined;
    return b.cert && !bc?.cA;
  });
  return naoAc?.cert ?? certs[0]?.cert ?? null;
}

export function lerPfx(arquivo: Buffer, senha: string): DadosCertificado {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(arquivo.toString('binary')));
    p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, senha);
  } catch (erro) {
    const msg = erro instanceof Error ? erro.message : String(erro);
    // forge avisa senha errada pela falha na verificação do MAC ou na decifragem das bolsas
    if (/MAC could not be verified|Invalid password|decrypt/i.test(msg)) throw new ErroCertificado('senha_incorreta');
    throw new ErroCertificado('arquivo_invalido', msg);
  }

  const cert = certificadoDoTitular(p12);
  if (!cert) throw new ErroCertificado('arquivo_invalido', 'nenhum certificado dentro do arquivo');

  const cnpj = extrairCnpj(cert);
  if (!cnpj) throw new ErroCertificado('certificado_sem_cnpj');

  const cn = campo(cert.subject, 'CN') ?? '';
  return {
    titular: cn.replace(/:\d{11,14}\s*$/, '').trim() || campo(cert.subject, 'O') || 'Titular não informado',
    cnpj,
    emissor: campo(cert.issuer, 'CN'),
    validoDe: dataBrasilia(cert.validity.notBefore),
    validoAte: dataBrasilia(cert.validity.notAfter),
    fimValidade: cert.validity.notAfter,
  };
}
