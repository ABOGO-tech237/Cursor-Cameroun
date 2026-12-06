import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import jsQR from "jsqr";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.CARD_PORT || 3456);
const base = `http://localhost:${port}`;
const password = "verify-pass";
const referral = "https://luma.com/spacexai-b7hw?tk=12OdNw";
const folder = "verify";
const storeDir = path.join(root, "data", "cards", folder);
const shots = process.env.CARD_SHOTS || "/opt/cursor/artifacts";
const referencePath =
  process.env.REFERENCE_CARD ||
  "/home/ubuntu/.cursor/projects/agent-repos-Cursor-Cameroun/assets/david-generated.png";
const decodeJsQr = jsQR.default || jsQR;
const chrome =
  process.env.CHROME_PATH ||
  ["/usr/bin/google-chrome", "/usr/local/bin/google-chrome"].find((candidate) => fs.existsSync(candidate));

fs.mkdirSync(shots, { recursive: true });
fs.rmSync(storeDir, { recursive: true, force: true });

function readPng(buffer) {
  return PNG.sync.read(buffer);
}

function decodeQr(png) {
  const regions = [
    [0, 0, png.width, png.height],
    [760, 820, png.width - 760, png.height - 820],
    [820, 860, 220, 180],
  ];
  for (const [x, y, w, h] of regions) {
    if (w < 20 || h < 20) continue;
    const cut = new PNG({ width: w, height: h });
    PNG.bitblt(png, cut, x, y, w, h, 0, 0);
    const code = decodeJsQr(new Uint8ClampedArray(cut.data), cut.width, cut.height);
    if (code?.data) return code.data;
  }
  return null;
}

function extractPortrait() {
  if (!fs.existsSync(referencePath)) {
    throw new Error(`Image de référence introuvable : ${referencePath}`);
  }
  const ref = readPng(fs.readFileSync(referencePath));
  if (ref.width !== 1080 || ref.height !== 1080) {
    throw new Error(`Référence ${ref.width}x${ref.height}`);
  }
  const photo = new PNG({ width: 400, height: 462 });
  PNG.bitblt(ref, photo, 616, 334, 400, 462, 0, 0);
  const dest = path.join("/tmp", "david-portrait.png");
  fs.writeFileSync(dest, PNG.sync.write(photo));
  return dest;
}

function startServer() {
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", String(port)],
    {
      cwd: root,
      env: {
        ...process.env,
        ADMIN_PASSWORD: password,
        AUTH_SECRET: "verify-secret-not-a-password",
        CARD_STORE: "disk",
        CARD_DATA_DIR: folder,
        DATABASE_URL: process.env.DATABASE_URL || "postgres://ci:ci@127.0.0.1:5432/cursor_cameroun",
        BLOB_READ_WRITE_TOKEN: "",
        BLOB_STORE_ID: "",
        VERCEL: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let log = "";
  child.stdout.on("data", (chunk) => {
    log += chunk;
  });
  child.stderr.on("data", (chunk) => {
    log += chunk;
  });
  const ready = (async () => {
    const deadline = Date.now() + 40000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) throw new Error(`server exited\n${log}`);
      try {
        const response = await fetch(`${base}/i-will-be-here`);
        if (response.ok) return;
      } catch {
        // Le serveur démarre encore.
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    throw new Error(`server timeout\n${log}`);
  })();
  return { child, ready };
}

async function main() {
  if (!chrome) throw new Error("Google Chrome introuvable.");
  const portrait = extractPortrait();
  const server = startServer();
  let browser;
  try {
    await server.ready;
    browser = await chromium.launch({
      executablePath: chrome,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "fr-FR",
      extraHTTPHeaders: { "Accept-Language": "fr" },
    });
    const page = await context.newPage();
    page.on("pageerror", (error) => console.error("PAGE", error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error("CONSOLE", msg.text());
    });
    await page.goto(`${base}/i-will-be-here`, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 1) throw new Error(`horizontal overflow ${overflow}px`);

    await page.getByLabel("Nom complet").fill("David Laurey KEMO TCHOUTA");
    await page.getByLabel("Métier ou rôle").fill("Software Developer");
    const frame = page.frameLocator("iframe");
    await frame
      .locator("#resume")
      .filter({ hasText: "I will be at the Grok Bot Meetup Douala on December 19. Join me there." })
      .waitFor();
    await page.locator("label.choice", { hasText: "Bénévole" }).click();
    await frame
      .locator("#resume")
      .filter({
        hasText:
          "I will be on site to welcome you, guide you and help make this Grok Bot Meetup a great day for everyone.",
      })
      .waitFor();
    await page.getByLabel(/Lien Luma/).fill(referral);
    await page.locator("input[type=file]").setInputFiles(portrait);
    await frame.locator("#photo img").waitFor();
    await frame.locator("#nom").filter({ hasText: "David Laurey KEMO TCHOUTA" }).waitFor();
    await frame.locator("#chip").filter({ hasText: /volunteer/i }).waitFor();
    await frame.locator("#qrlabel").filter({ hasText: "luma.com/spacexai-b7hw?tk=12OdNw" }).waitFor();

    const metrics = await frame.locator("h1").evaluate((el) => {
      const card = el.closest(".card");
      const nom = card.querySelector("#nom");
      const resume = card.querySelector("#resume");
      const photo = card.querySelector(".photo");
      const style = getComputedStyle(el);
      return {
        h1: style.fontSize,
        color: style.color,
        weight: style.fontWeight,
        family: style.fontFamily,
        nomH: nom.getBoundingClientRect().height,
        resumeTop: Math.round(resume.getBoundingClientRect().top - card.getBoundingClientRect().top),
        photo: [
          Math.round(photo.getBoundingClientRect().width),
          Math.round(photo.getBoundingClientRect().height),
        ],
        card: [
          Math.round(card.getBoundingClientRect().width),
          Math.round(card.getBoundingClientRect().height),
        ],
      };
    });
    console.log("metrics", metrics);
    if (metrics.h1 !== "156px") throw new Error(`title size ${metrics.h1}`);
    if (metrics.color !== "rgb(106, 63, 230)") throw new Error(`title color ${metrics.color}`);
    if (Number(metrics.weight) < 750) throw new Error(`title weight ${metrics.weight}`);
    if (!/InterV/i.test(metrics.family)) throw new Error(`font ${metrics.family}`);
    if (metrics.nomH > 48) throw new Error(`name wrapped, height ${metrics.nomH}`);
    if (metrics.card[0] !== 1080 || metrics.card[1] !== 1080) throw new Error(`card box ${metrics.card}`);
    if (metrics.photo[0] !== 400 || metrics.photo[1] !== 462) throw new Error(`photo box ${metrics.photo}`);

    const bodyText = await frame.locator(".card").innerText();
    if (/[—–]/.test(bodyText)) throw new Error("dash in card");
    if (/SpaceXAI/.test(bodyText) || /official/i.test(bodyText) || /officiel/i.test(bodyText)) {
      throw new Error("forbidden word on card");
    }
    if (/SpaceX(?!SI)/.test(bodyText)) throw new Error("SpaceX alone on card");

    await page.screenshot({ path: path.join(shots, "formulaire-mobile.png"), fullPage: true });

    const downloadPromise = page.waitForEvent("download", { timeout: 60000 });
    await page.getByRole("button", { name: "Valider et télécharger" }).click();
    const download = await downloadPromise;
    const generatedPath = path.join(shots, "carte-david.png");
    await download.saveAs(generatedPath);
    await page.getByRole("status").filter({ hasText: "Carte enregistrée" }).waitFor({ timeout: 20000 });

    const generated = readPng(fs.readFileSync(generatedPath));
    if (generated.width !== 1080 || generated.height !== 1080) {
      throw new Error(`png size ${generated.width}x${generated.height}`);
    }
    const qr = decodeQr(generated);
    console.log("qr", qr);
    if (qr !== referral) throw new Error(`QR decoded ${qr}`);

    const stored = fs.readdirSync(storeDir).filter((name) => name.endsWith(".png"));
    if (stored.length !== 1) throw new Error(`stored png count ${stored.length}`);
    const storedBuf = fs.readFileSync(path.join(storeDir, stored[0]));
    if (!storedBuf.equals(fs.readFileSync(generatedPath))) throw new Error("stored png differs from download");
    const meta = JSON.parse(
      fs.readFileSync(path.join(storeDir, stored[0].replace(/\.png$/, ".json")), "utf8"),
    );
    if (meta.name !== "David Laurey KEMO TCHOUTA") throw new Error(meta.name);
    if (meta.role !== "Software Developer") throw new Error(meta.role);
    if (meta.badge !== "VOLUNTEER") throw new Error(meta.badge);
    if (meta.referralUrl !== referral) throw new Error(meta.referralUrl);

    const login = await page.request.post(`${base}/api/auth/login`, {
      data: { password },
    });
    if (!login.ok()) throw new Error(`login ${login.status()} ${await login.text()}`);

    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${base}/admin/cards`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "David Laurey KEMO TCHOUTA" }).waitFor();
    await page.getByRole("link", { name: "Tout télécharger (.zip)" }).waitFor();
    await page.locator("article img").waitFor();
    await page.screenshot({ path: path.join(shots, "admin-cartes.png"), fullPage: true });

    const zip = await page.request.get(`${base}/api/admin/cards/export`);
    if (!zip.ok()) throw new Error(`zip ${zip.status()} ${await zip.text()}`);
    const zipBytes = Buffer.from(await zip.body());
    if (zipBytes[0] !== 0x50 || zipBytes[1] !== 0x4b) throw new Error("zip magic");

    const english = await page.goto(`${base}/en/i-will-be-here`, { waitUntil: "domcontentloaded" });
    if (!english?.ok()) throw new Error(`english page ${english?.status()}`);
    await page.getByRole("button", { name: "Validate and download" }).waitFor();

    console.log("verify ok");
  } finally {
    if (browser) await browser.close();
    server.child.kill("SIGTERM");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
