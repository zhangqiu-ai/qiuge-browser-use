import type { AccountRow, Env, TokenPayload } from "./types";

const encoder = new TextEncoder();

export function randomId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replaceAll("-", "")}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function jsonText(value: unknown): string {
  return JSON.stringify(value ?? null);
}

export function base64Url(bytes: ArrayBuffer | Uint8Array): string {
  const array = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (const byte of array) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function decodeBase64UrlBuffer(value: string): ArrayBuffer {
  const decoded = decodeBase64Url(value);
  return decoded.buffer.slice(
    decoded.byteOffset,
    decoded.byteOffset + decoded.byteLength,
  ) as ArrayBuffer;
}

function bytes(length: number): Uint8Array {
  const buffer = new Uint8Array(length);
  crypto.getRandomValues(buffer);
  return buffer;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function tokenSecret(env: Env): string {
  return env.JWT_SECRET || "qiuge-cloud-server-dev-insecure-secret";
}

export async function hashPassword(
  password: string,
  salt = base64Url(bytes(16)),
): Promise<{ salt: string; hash: string }> {
  let digestInput = encoder.encode(`${salt}:${password}`);
  for (let index = 0; index < 2048; index += 1) {
    digestInput = new Uint8Array(
      await crypto.subtle.digest("SHA-256", digestInput),
    );
  }
  return { salt, hash: base64Url(digestInput) };
}

export async function verifyPassword(
  password: string,
  salt: string,
  expectedHash: string,
): Promise<boolean> {
  const actual = await hashPassword(password, salt);
  return timingSafeEqual(actual.hash, expectedHash);
}

function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

export async function signToken(
  account: AccountRow,
  env: Env,
  ttlSeconds = 60 * 60 * 24 * 14,
): Promise<{
  token: string;
  payload: TokenPayload;
}> {
  const now = Math.floor(Date.now() / 1000);
  const payload: TokenPayload = {
    iss: env.JWT_ISSUER || "qiuge-cloud-server",
    sub: account.id,
    email: account.email,
    jti: randomId("jti"),
    iat: now,
    exp: now + ttlSeconds,
  };
  const header = { alg: "HS256", typ: "JWT" };
  const unsigned = `${base64Url(encoder.encode(JSON.stringify(header)))}.${base64Url(
    encoder.encode(JSON.stringify(payload)),
  )}`;
  const key = await importHmacKey(tokenSecret(env));
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(unsigned),
  );
  return { token: `${unsigned}.${base64Url(signature)}`, payload };
}

export async function verifyToken(
  token: string,
  env: Env,
): Promise<TokenPayload | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const key = await importHmacKey(tokenSecret(env));
  const verified = await crypto.subtle.verify(
    "HMAC",
    key,
    decodeBase64UrlBuffer(signature),
    encoder.encode(`${header}.${payload}`),
  );
  if (!verified) return null;

  const decoded = new TextDecoder().decode(decodeBase64Url(payload));
  const parsed = JSON.parse(decoded) as TokenPayload;
  if (parsed.iss !== (env.JWT_ISSUER || "qiuge-cloud-server")) return null;
  if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
  return parsed;
}

export async function signSnapshot(
  payload: unknown,
  env: Env,
): Promise<string> {
  const key = await importHmacKey(tokenSecret(env));
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(JSON.stringify(payload)),
  );
  return base64Url(signature);
}

export async function hashOpaqueValue(
  value: string,
  env: Env,
): Promise<string> {
  const key = await importHmacKey(tokenSecret(env));
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(value),
  );
  return base64Url(signature);
}
