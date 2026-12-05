import { chipFor, resumeFor, type Badge } from "@/lib/cards/copy";
import { displayText, initialsFor } from "@/lib/cards/text";

export type CardView = {
  name: string;
  role: string;
  badge: Badge;
  photoUrl: string | null;
  qrDataUrl: string;
  linkLabel: string;
};

export function paintCard(doc: Document, view: CardView) {
  const chip = doc.getElementById("chip");
  const resume = doc.getElementById("resume");
  const nom = doc.getElementById("nom");
  const role = doc.getElementById("role");
  const label = doc.getElementById("qrlabel");
  const qr = doc.getElementById("qr") as HTMLImageElement | null;
  const photo = doc.getElementById("photo");
  if (!chip || !resume || !nom || !role || !label || !qr || !photo) return;

  chip.textContent = chipFor(view.badge);
  resume.textContent = resumeFor(view.badge);
  nom.textContent = displayText(view.name);
  role.replaceChildren();
  const roleLine = doc.createElement("div");
  roleLine.textContent = displayText(view.role);
  role.appendChild(roleLine);
  label.textContent = view.linkLabel;
  if (view.qrDataUrl && qr.src !== view.qrDataUrl) qr.src = view.qrDataUrl;

  if (view.photoUrl) {
    photo.className = "photo";
    let img = photo.querySelector("img") as HTMLImageElement | null;
    if (!img) {
      photo.replaceChildren();
      img = doc.createElement("img");
      img.alt = "";
      photo.appendChild(img);
    }
    if (img.src !== view.photoUrl) img.src = view.photoUrl;
  } else {
    photo.className = "photo initials";
    photo.replaceChildren();
    const span = doc.createElement("span");
    span.id = "initials";
    span.textContent = initialsFor(view.name);
    photo.appendChild(span);
  }

  fitIdentity(doc);
  fitQr(doc);
}

function fitIdentity(doc: Document) {
  const id = doc.querySelector(".id") as HTMLElement | null;
  const nom = doc.getElementById("nom");
  const role = doc.getElementById("role");
  if (!id || !nom || !role) return;
  nom.style.fontSize = "";
  nom.style.lineHeight = "";
  role.style.fontSize = "";
  role.style.lineHeight = "";
  let nomSize = 32;
  let roleSize = 20;
  for (let i = 0; i < 18; i += 1) {
    nom.style.fontSize = nomSize === 32 ? "" : `${nomSize}px`;
    role.style.fontSize = roleSize === 20 ? "" : `${roleSize}px`;
    role.style.lineHeight = roleSize === 20 ? "" : `${Math.round(roleSize * 1.35)}px`;
    const bottom = id.offsetTop + id.offsetHeight;
    const tooTall = bottom > 816;
    const tooWide = nom.scrollWidth > nom.clientWidth + 1 || role.scrollWidth > role.clientWidth + 1;
    if (!tooTall && !tooWide) break;
    if (nomSize > 18) nomSize -= 1;
    else if (roleSize > 13) roleSize -= 1;
    else break;
  }
}

function fitQr(doc: Document) {
  const small = doc.getElementById("qrlabel");
  const card = doc.querySelector(".card");
  if (!small || !card) return;
  small.classList.remove("fit");
  small.style.fontSize = "";
  const cardRect = card.getBoundingClientRect();
  const rect = small.getBoundingClientRect();
  const overflows = rect.right > cardRect.right - 36 || rect.left < cardRect.left + 36;
  if (!overflows) return;
  small.classList.add("fit");
  let size = 12;
  for (let i = 0; i < 4; i += 1) {
    const next = small.getBoundingClientRect();
    if (next.bottom < cardRect.bottom - 8) break;
    size -= 1;
    small.style.fontSize = `${size}px`;
  }
}
