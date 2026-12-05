import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { getCardPng, listCards, saveCard } from "./store";

const previous = {
  CARD_STORE: process.env.CARD_STORE,
  CARD_DATA_DIR: process.env.CARD_DATA_DIR,
  VERCEL: process.env.VERCEL,
};

const folder = `test-${process.pid}`;

before(() => {
  process.env.CARD_STORE = "disk";
  process.env.CARD_DATA_DIR = folder;
  delete process.env.VERCEL;
});

after(async () => {
  if (previous.CARD_STORE === undefined) delete process.env.CARD_STORE;
  else process.env.CARD_STORE = previous.CARD_STORE;
  if (previous.CARD_DATA_DIR === undefined) delete process.env.CARD_DATA_DIR;
  else process.env.CARD_DATA_DIR = previous.CARD_DATA_DIR;
  if (previous.VERCEL === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = previous.VERCEL;
  await rm(path.join(process.cwd(), "data", "cards", folder), { recursive: true, force: true });
});

describe("stockage local des cartes", () => {
  it("écrit le PNG et le JSON, puis les relit du plus récent au plus ancien", async () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);
    const older = {
      id: "11111111-1111-4111-8111-111111111111",
      name: "Awa Ngo",
      role: "Designer",
      badge: "ATTENDEE" as const,
      referralUrl: "https://luma.com/spacexai-b7hw",
      createdAt: "2026-12-01T08:00:00.000Z",
    };
    const newer = {
      id: "22222222-2222-4222-8222-222222222222",
      name: "David Laurey KEMO TCHOUTA",
      role: "Software Developer",
      badge: "VOLUNTEER" as const,
      referralUrl: "https://luma.com/spacexai-b7hw?tk=12OdNw",
      createdAt: "2026-12-05T10:00:00.000Z",
    };
    await saveCard(older, png);
    await saveCard(newer, png);
    const listed = await listCards();
    assert.deepEqual(listed.map((card) => card.id), [newer.id, older.id]);
    const stored = await getCardPng(newer.id);
    assert.ok(stored);
    assert.equal(Buffer.compare(stored, png), 0);
    await assert.rejects(() => getCardPng("../secret"));
  });
});
