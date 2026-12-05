import { mkdir, readdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { Badge } from "./copy";

export type CardRecord = {
  id: string;
  name: string;
  role: string;
  badge: Badge;
  referralUrl: string;
  createdAt: string;
};

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function diskDir() {
  // Sous-dossier optionnel, toujours sous data/cards, pour que le
  // traceur de Next reste dans ce dossier et n'embarque pas le projet.
  const extra = (process.env.CARD_DATA_DIR ?? "").replace(/^\/+/, "").replace(/\.\.(\/|$)/g, "");
  return path.join(process.cwd(), "data", "cards", extra);
}

function blobAccess(): "public" | "private" {
  if (process.env.BLOB_ACCESS === "public") return "public";
  if (process.env.BLOB_ACCESS === "private") return "private";
  return process.env.BLOB_READ_WRITE_TOKEN ? "public" : "private";
}

export function blobEnabled() {
  if (process.env.CARD_STORE === "disk") return false;
  if (process.env.CARD_STORE === "blob") return true;
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function assertId(id: string) {
  if (!ID_RE.test(id)) throw new Error("Identifiant invalide.");
}

async function blobPut(pathname: string, body: Buffer | string, contentType: string) {
  const { put } = await import("@vercel/blob");
  await put(pathname, body, {
    access: blobAccess(),
    contentType,
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

async function blobRead(pathname: string): Promise<Buffer | null> {
  const { get } = await import("@vercel/blob");
  const result = await get(pathname, { access: blobAccess() });
  if (!result || result.statusCode !== 200 || !result.stream) return null;
  return Buffer.from(await new Response(result.stream).arrayBuffer());
}

async function mapPool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let index = 0;
  async function worker() {
    while (index < items.length) {
      const current = index++;
      out[current] = await fn(items[current]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, () => worker()));
  return out;
}

function isCardRecord(value: unknown): value is CardRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<CardRecord>;
  return Boolean(record.id && record.createdAt && record.name && record.role && record.badge && record.referralUrl);
}

export async function saveCard(record: CardRecord, png: Buffer) {
  assertId(record.id);
  if (process.env.VERCEL && !blobEnabled()) {
    throw new Error("Le stockage Blob n'est pas configuré.");
  }
  if (blobEnabled()) {
    await blobPut(`cards/${record.id}.png`, png, "image/png");
    await blobPut(
      `cards/${record.id}.json`,
      JSON.stringify(record),
      "application/json; charset=utf-8",
    );
    return;
  }
  const dir = diskDir();
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${record.id}.png`), png);
  await writeFile(path.join(dir, `${record.id}.json`), JSON.stringify(record));
}

export async function getCardPng(id: string) {
  assertId(id);
  if (blobEnabled()) return blobRead(`cards/${id}.png`);
  try {
    return await readFile(path.join(diskDir(), `${id}.png`));
  } catch {
    return null;
  }
}

export async function listCards(): Promise<CardRecord[]> {
  if (blobEnabled()) {
    const { list } = await import("@vercel/blob");
    const blobs = [];
    let cursor: string | undefined;
    do {
      const page = await list({ prefix: "cards/", cursor, limit: 1000 });
      blobs.push(...page.blobs);
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
    const jsonBlobs = blobs.filter((blob) => blob.pathname.endsWith(".json"));
    const records = await mapPool(jsonBlobs, 8, async (blob) => {
      const buf = await blobRead(blob.pathname);
      if (!buf) return null;
      try {
        return JSON.parse(buf.toString("utf8")) as unknown;
      } catch {
        return null;
      }
    });
    return records
      .filter(isCardRecord)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const dir = diskDir();
  await mkdir(dir, { recursive: true });
  const files = await readdir(dir);
  const records: CardRecord[] = [];
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    try {
      const raw = await readFile(path.join(dir, file), "utf8");
      const parsed = JSON.parse(raw) as unknown;
      if (isCardRecord(parsed)) records.push(parsed);
    } catch {
      // Fichier à moitié écrit : on le saute.
    }
  }
  records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return records;
}
