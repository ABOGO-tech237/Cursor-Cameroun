import assert from "node:assert/strict";
import { scryptSync, randomBytes } from "node:crypto";
import { after, describe, it } from "node:test";
import { DEFAULT_ADMIN_PASSWORD_HASH } from "./default-admin-password-hash";
import {
  parseScryptHash,
  passwordMatchesScryptHash,
  verifyAdminPassword,
} from "./admin-password";

const previous = {
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
  ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH,
};

function restoreEnv() {
  if (previous.ADMIN_PASSWORD === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = previous.ADMIN_PASSWORD;
  if (previous.ADMIN_PASSWORD_HASH === undefined) delete process.env.ADMIN_PASSWORD_HASH;
  else process.env.ADMIN_PASSWORD_HASH = previous.ADMIN_PASSWORD_HASH;
}

after(() => {
  restoreEnv();
});

/** Empreinte produite ici, indépendamment du vérifieur. */
function encodeScrypt(password: string, N: number): string {
  const r = 8;
  const p = 1;
  const keylen = 64;
  const salt = randomBytes(16);
  const hash = scryptSync(Buffer.from(password, "utf8"), salt, keylen, {
    N,
    r,
    p,
    maxmem: 32 * 1024 * 1024,
  });
  return `scrypt$${N}$${r}$${p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

describe("empreinte scrypt", () => {
  it("accepte le couple mot de passe / empreinte généré dans le test", async () => {
    const password = "phrase-connue-du-test";
    const encoded = encodeScrypt(password, 1024);
    const parsed = parseScryptHash(encoded);
    assert.ok(parsed);
    assert.equal(parsed.N, 1024);
    assert.equal(parsed.r, 8);
    assert.equal(parsed.p, 1);
    assert.equal(parsed.salt.length, 16);
    assert.equal(parsed.hash.length, 64);
    assert.equal(await passwordMatchesScryptHash(password, encoded), true);
  });

  it("accepte les paramètres du dépôt (N=16384, r=8, p=1, 64 octets)", async () => {
    const password = "phrase-connue-cout-depot";
    const encoded = encodeScrypt(password, 16384);
    assert.equal(await passwordMatchesScryptHash(password, encoded), true);
    assert.equal(await passwordMatchesScryptHash("autre-mot-de-passe", encoded), false);
  });

  it("refuse un mauvais mot de passe", async () => {
    const encoded = encodeScrypt("phrase-connue-du-test", 1024);
    assert.equal(await passwordMatchesScryptHash("phrase-incorrecte", encoded), false);
  });

  it("reconnaît l'empreinte commitée et refuse un mot de passe arbitraire", async () => {
    const parsed = parseScryptHash(DEFAULT_ADMIN_PASSWORD_HASH);
    assert.ok(parsed);
    assert.equal(parsed.N, 16384);
    assert.equal(parsed.r, 8);
    assert.equal(parsed.p, 1);
    assert.equal(parsed.salt.length, 16);
    assert.equal(parsed.hash.length, 64);
    assert.equal(
      await passwordMatchesScryptHash("ceci-n-est-pas-le-mot-de-passe", DEFAULT_ADMIN_PASSWORD_HASH),
      false,
    );
  });

  it("refuse une empreinte malformée sans lever d'exception", async () => {
    const valid = encodeScrypt("phrase-connue-du-test", 1024);
    const [, , , , salt, hash] = valid.split("$");
    const samples = [
      "",
      "scrypt",
      "scrypt$16384$8$1",
      `SCRYPT$1024$8$1$${salt}$${hash}`,
      `scrypt$3$8$1$${salt}$${hash}`,
      `scrypt$1024$0$1$${salt}$${hash}`,
      `scrypt$1024$8$1$****$****`,
      `scrypt$1024$8$1$${salt}$${hash}$extra`,
      `scrypt$1024$8$1$ ${salt}$${hash}`,
      `scrypt$65536$8$1$${salt}$${hash}`,
      `scrypt$1024$8$1$${Buffer.alloc(4).toString("base64")}$${hash}`,
      `scrypt$1024$8$1$${salt}$${Buffer.alloc(8).toString("base64")}`,
    ];

    for (const sample of samples) {
      assert.equal(parseScryptHash(sample), null, sample);
      assert.equal(await passwordMatchesScryptHash("phrase-connue-du-test", sample), false, sample);
    }
  });
});

describe("verifyAdminPassword", { concurrency: false }, () => {
  it("accepte ADMIN_PASSWORD même si l'empreinte est inutilisable", async () => {
    process.env.ADMIN_PASSWORD = "clair-existant";
    process.env.ADMIN_PASSWORD_HASH = "pas-une-empreinte";
    assert.equal(await verifyAdminPassword("clair-existant"), true);
    assert.equal(await verifyAdminPassword("autre"), false);
    restoreEnv();
  });

  it("accepte l'empreinte d'environnement quand le clair ne correspond pas", async () => {
    const password = "phrase-connue-du-test";
    const encoded = encodeScrypt(password, 1024);
    process.env.ADMIN_PASSWORD = "clair-existant";
    process.env.ADMIN_PASSWORD_HASH = encoded;
    assert.equal(await verifyAdminPassword(password), true);
    assert.equal(await verifyAdminPassword("clair-existant"), true);
    assert.equal(await verifyAdminPassword("ni-l-un-ni-l-autre"), false);
    restoreEnv();
  });

  it("retombe sur l'empreinte du dépôt si ADMIN_PASSWORD_HASH est vide", async () => {
    delete process.env.ADMIN_PASSWORD;
    process.env.ADMIN_PASSWORD_HASH = "   ";
    assert.equal(await verifyAdminPassword("ceci-n-est-pas-le-mot-de-passe"), false);
    const password = "phrase-connue-du-test";
    process.env.ADMIN_PASSWORD_HASH = encodeScrypt(password, 1024);
    assert.equal(await verifyAdminPassword(password), true);
    restoreEnv();
  });

  it("refuse une valeur qui n'est pas une chaîne", async () => {
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_PASSWORD_HASH;
    assert.equal(await verifyAdminPassword(""), false);
    assert.equal(await verifyAdminPassword(undefined), false);
    assert.equal(await verifyAdminPassword(0), false);
    restoreEnv();
  });
});
