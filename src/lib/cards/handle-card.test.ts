import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { handleCardPost } from "./handle-card";
import type { CardRecord } from "./store";
import { createMemoryRateLimiter } from "@/lib/security/rate-limit";

const t = (key: string) => key;

function pngFile() {
  const bytes = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9]);
  return new File([bytes], "carte.png", { type: "image/png" });
}

function request(fields: Record<string, string | File>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return new Request("http://localhost/api/cards", { method: "POST", body: form });
}

function deps(limit = 5) {
  const saved: Array<{ record: CardRecord; png: Buffer }> = [];
  return {
    saved,
    attemptLimiter: createMemoryRateLimiter({ limit, windowMs: 60_000 }),
    storeLimiter: createMemoryRateLimiter({ limit, windowMs: 60_000 }),
    saveCard: async (record: CardRecord, png: Buffer) => {
      saved.push({ record, png });
    },
    now: () => new Date("2026-12-05T12:00:00.000Z"),
  };
}

describe("handleCardPost", () => {
  it("enregistre une carte valide et ignore le honeypot vide", async () => {
    const kit = deps();
    const response = await handleCardPost(
      request({
        name: "David Laurey KEMO TCHOUTA",
        role: "Software Developer",
        badge: "VOLUNTEER",
        referral: "https://luma.com/spacexai-b7hw?tk=12OdNw",
        hp: "",
        image: pngFile(),
      }),
      t,
      kit,
    );
    assert.equal(response.status, 200);
    const body = (await response.json()) as { ok: boolean; id: string };
    assert.equal(body.ok, true);
    assert.equal(kit.saved.length, 1);
    assert.equal(kit.saved[0].record.name, "David Laurey KEMO TCHOUTA");
    assert.equal(kit.saved[0].record.badge, "VOLUNTEER");
    assert.equal(kit.saved[0].record.referralUrl, "https://luma.com/spacexai-b7hw?tk=12OdNw");
    assert.equal(kit.saved[0].record.id, body.id);
  });

  it("répond comme un succès sans rien écrire si le honeypot est rempli", async () => {
    const kit = deps();
    const response = await handleCardPost(
      request({
        name: "David Laurey KEMO TCHOUTA",
        role: "Software Developer",
        badge: "ATTENDEE",
        referral: "",
        hp: "robot",
        image: pngFile(),
      }),
      t,
      kit,
    );
    assert.equal(response.status, 200);
    assert.equal(kit.saved.length, 0);
  });

  it("refuse un mauvais lien et un nom interdit", async () => {
    const kit = deps();
    const badLink = await handleCardPost(
      request({
        name: "Awa Ngo",
        role: "Designer",
        badge: "ATTENDEE",
        referral: "https://example.com",
        image: pngFile(),
      }),
      t,
      kit,
    );
    assert.equal(badLink.status, 400);
    const badName = await handleCardPost(
      request({
        name: "SpaceX Fan",
        role: "Designer",
        badge: "ATTENDEE",
        referral: "",
        image: pngFile(),
      }),
      t,
      kit,
    );
    assert.equal(badName.status, 400);
    assert.equal(kit.saved.length, 0);
  });

  it("limite les enregistrements", async () => {
    const kit = deps(1);
    const fields = {
      name: "Awa Ngo",
      role: "Designer",
      badge: "ATTENDEE",
      referral: "",
      image: pngFile(),
    };
    const first = await handleCardPost(request(fields), t, kit);
    const second = await handleCardPost(request(fields), t, kit);
    assert.equal(first.status, 200);
    assert.equal(second.status, 429);
    assert.equal(second.headers.get("Retry-After") !== null, true);
  });
});
