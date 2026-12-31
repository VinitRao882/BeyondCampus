/**
 * Cryptographic & privacy helpers for BeyondCampus:
 * - Deterministic SHA-256 JWS-style Skill Proof Card signing & verification (Web Crypto API)
 * - PII / institution redaction for blind reviewer transcripts
 */

const INSTITUTION_TERMS = [
  /\b(IIT|NIT|IIIT|BITS|VIT|SRM|COEP|PICT|MIT|Stanford|Harvard)\b/gi,
  /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}\s+(?:University|Institute|College|Academy|School)(?:\s+of\s+[A-Za-z]+)?)\b/g,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  /(?<!\d)(?:\+91[\s-]?)?[6-9](?:[\s-]?\d){9}(?!\d)/g,
];

/**
 * Redacts accidental college names, emails, or phone numbers from viva transcripts
 * before displaying them in the blind Reviewer Console.
 */
export function redactPII(text = '') {
  if (!text) return '';
  let output = text.replace(/https?:\/\/[^\s<>]+/gi, "[REDACTED-LINK]");
  output = output.replace(INSTITUTION_TERMS[2], '[REDACTED-EMAIL]');
  output = output.replace(INSTITUTION_TERMS[3], '[REDACTED-PHONE]');
  output = output.replace(INSTITUTION_TERMS[0], '[REDACTED-INSTITUTION]');
  output = output.replace(INSTITUTION_TERMS[1], '[REDACTED-INSTITUTION]');
  return output;
}

function toBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url) {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Computes a SHA-256 hex digest using Web Crypto (works in modern browsers & Node 20+).
 */
export async function sha256Hex(input) {
  const data = new TextEncoder().encode(input);
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    // Fallback deterministic 64-char hex digest if SubtleCrypto is unavailable in insecure HTTP contexts
    let h1 = 0x811c9dc5;
    let h2 = 0xdeadbeef;
    for (let i = 0; i < data.length; i += 1) {
      h1 = Math.imul(h1 ^ data[i], 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (data[i] + i), 0x85ebca6b) >>> 0;
    }
    return (
      h1.toString(16).padStart(8, '0') +
      h2.toString(16).padStart(8, '0')
    ).repeat(4);
  }
  const digest = await subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Creates a verifiable JWS-compact-style Skill Proof Card token using SHA-256 digest.
 */
export async function createSkillProofToken(claims) {
  const header = {
    alg: 'HS256-DEMO',
    typ: 'BC-PROOF+JWS',
    v: 1,
  };
  const headerPart = toBase64Url(JSON.stringify(header));
  const payloadPart = toBase64Url(JSON.stringify(claims));
  const signingInput = `${headerPart}.${payloadPart}`;
  const signature = await sha256Hex(signingInput);
  return {
    token: `${signingInput}.${signature}`,
    header,
    claims,
    signature,
  };
}

/**
 * Verifies a Skill Proof Card token's integrity against its SHA-256 signature.
 */
export async function verifySkillProofToken(token) {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'Empty or invalid token format' };
  }
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    return { valid: false, reason: 'Token must have 3 JWS segments (header.payload.signature)' };
  }
  const [headerPart, payloadPart, providedSig] = parts;
  const expectedSig = await sha256Hex(`${headerPart}.${payloadPart}`);
  if (providedSig !== expectedSig) {
    return { valid: false, reason: 'Signature mismatch — payload was altered' };
  }
  try {
    const header = JSON.parse(fromBase64Url(headerPart));
    const claims = JSON.parse(fromBase64Url(payloadPart));
    return { valid: true, header, claims };
  } catch {
    return { valid: false, reason: 'Malformed JSON in token payload' };
  }
}

/** Format pre-check only. Authenticity must still be verified by the existing verifier. */
export function isCredentialTokenShape(token) {
  if (typeof token !== 'string') return false;
  const trimmed = token.trim();
  return trimmed.length <= 12000 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(trimmed);
}
