import { scrypt, timingSafeEqual } from "node:crypto";
import { DEFAULT_ADMIN_PASSWORD_HASH } from "./default-admin-password-hash";

/**
 * Défaut historique de Node (`32 * 1024 * 1024`). N=16384, r=8, p=1 demande
 * environ 16 Mio (128·r·(N + p + 2)) : le défaut suffit, on le fixe quand même.
 */
const SCRYPT_MAXMEM_FLOOR = 32 * 1024 * 1024;
/** Au-delà, l'empreinte est refusée au lieu d'allouer. */
const SCRYPT_MAXMEM_CEILING = 64 * 1024 * 1024;

const MAX_N = 1 << 20;
const MAX_R = 32;
const MAX_P = 16;
const MIN_SALT_BYTES = 8;
const MAX_SALT_BYTES = 64;
const MIN_HASH_BYTES = 32;
const MAX_HASH_BYTES = 128;

export type ScryptPasswordHash = {
  N: number;
  r: number;
  p: number;
  salt: Buffer;
  hash: Buffer;
};

function parseCount(raw: string, max: number): number | null {
  if (!/^[1-9]\d{0,9}$/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > max) return null;
  return value;
}

function decodeBase64(value: string): Buffer | null {
  if (value.length < 4 || value.length % 4 !== 0) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) return null;
  const decoded = Buffer.from(value, "base64");
  if (decoded.length === 0 || decoded.toString("base64") !== value) return null;
  return decoded;
}

/** Plafond `maxmem` explicite. `null` si le coût dépasse le plafond. */
export function scryptMaxmem(N: number, r: number, p: number): number | null {
  const blocks = N + p + 2;
  if (!Number.isSafeInteger(blocks)) return null;
  const required = 128 * r * blocks;
  if (!Number.isSafeInteger(required) || required < 1 || required > SCRYPT_MAXMEM_CEILING) {
    return null;
  }
  return Math.max(required, SCRYPT_MAXMEM_FLOOR);
}

function isPowerOfTwo(value: number): boolean {
  return value >= 2 && (value & (value - 1)) === 0;
}

/** Lit une empreinte `scrypt$N$r$p$<sel>$<hash>`. `null` si elle est inutilisable. */
export function parseScryptHash(encoded: string): ScryptPasswordHash | null {
  if (typeof encoded !== "string") return null;
  const parts = encoded.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return null;

  const N = parseCount(parts[1], MAX_N);
  const r = parseCount(parts[2], MAX_R);
  const p = parseCount(parts[3], MAX_P);
  if (N === null || r === null || p === null || !isPowerOfTwo(N)) return null;

  const salt = decodeBase64(parts[4]);
  const hash = decodeBase64(parts[5]);
  if (!salt || !hash) return null;
  if (salt.length < MIN_SALT_BYTES || salt.length > MAX_SALT_BYTES) return null;
  if (hash.length < MIN_HASH_BYTES || hash.length > MAX_HASH_BYTES) return null;
  if (scryptMaxmem(N, r, p) === null) return null;
  return { N, r, p, salt, hash };
}

function deriveKey(password: string, params: ScryptPasswordHash, maxmem: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      Buffer.from(password, "utf8"),
      params.salt,
      params.hash.length,
      { N: params.N, r: params.r, p: params.p, maxmem },
      (error, derived) => {
        if (error || !derived) reject(error ?? new Error("scrypt"));
        else resolve(derived);
      },
    );
  });
}

/**
 * Vrai si `password` correspond à l'empreinte. Une empreinte malformée,
 * ou un échec de scrypt, renvoie `false` sans lever d'exception.
 * `keylen` est la longueur de l'empreinte décodée (64 octets pour le dépôt).
 */
export async function passwordMatchesScryptHash(password: string, encoded: string): Promise<boolean> {
  if (typeof password !== "string") return false;
  const params = parseScryptHash(encoded);
  if (!params) return false;
  const maxmem = scryptMaxmem(params.N, params.r, params.p);
  if (maxmem === null) return false;

  try {
    const derived = await deriveKey(password, params, maxmem);
    if (derived.length !== params.hash.length) return false;
    return timingSafeEqual(derived, params.hash);
  } catch {
    return false;
  }
}

/** Empreinte effective : `ADMIN_PASSWORD_HASH`, sinon celle du dépôt. */
export function configuredAdminPasswordHash(): string {
  const fromEnv = process.env.ADMIN_PASSWORD_HASH?.trim();
  return fromEnv ? fromEnv : DEFAULT_ADMIN_PASSWORD_HASH;
}

/**
 * Connexion admin. Réussit si le mot de passe est égal à `ADMIN_PASSWORD`
 * (quand cette variable est définie) ou s'il correspond à l'empreinte scrypt.
 */
export async function verifyAdminPassword(password: unknown): Promise<boolean> {
  if (typeof password !== "string" || password.length === 0) return false;

  const plain = process.env.ADMIN_PASSWORD;
  if (typeof plain === "string" && plain.length > 0 && password === plain) {
    return true;
  }

  return passwordMatchesScryptHash(password, configuredAdminPasswordHash());
}
