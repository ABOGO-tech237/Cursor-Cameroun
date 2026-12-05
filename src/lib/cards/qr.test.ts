import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PNG } from "pngjs";
import jsQR from "jsqr";
import { makeQr } from "./qr";

const referral = "https://luma.com/spacexai-b7hw?tk=12OdNw";

describe("QR de la carte", () => {
  it("encode exactement le lien personnel de David", async () => {
    const dataUrl = await makeQr(referral);
    const buffer = Buffer.from(dataUrl.split(",")[1], "base64");
    const png = PNG.sync.read(buffer);
    const decode = (jsQR as unknown as { default?: typeof jsQR }) .default ?? jsQR;
    const code = decode(new Uint8ClampedArray(png.data), png.width, png.height);
    assert.equal(code?.data, referral);
  });
});
