export async function makeQr(url: string) {
  const QRCode = (await import("qrcode")).default;
  const created = QRCode.create(url, { errorCorrectionLevel: "M" });
  const modules = created.modules.size;
  const scale = Math.max(4, Math.floor(448 / modules));
  return QRCode.toDataURL(url, {
    errorCorrectionLevel: "M",
    margin: 0,
    width: modules * scale,
    color: { dark: "#000000", light: "#ffffff" },
  });
}
