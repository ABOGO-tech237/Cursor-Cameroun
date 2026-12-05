import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import { BASE_URL, COPY } from "@/lib/cards/copy";
import { displayText, isPng, parseReferral } from "@/lib/cards/text";
import { cardFieldErrors, createCardSchema, readCardFields } from "./card";

const t = (key: string) => key;
const schema = createCardSchema(t);

const david = {
  name: "David Laurey KEMO TCHOUTA",
  role: "Software Developer",
  badge: "VOLUNTEER",
  referral: "https://luma.com/spacexai-b7hw?tk=12OdNw",
};

describe("createCardSchema", () => {
  it("accepte la carte de David et conserve le lien personnel", () => {
    const parsed = schema.safeParse(david);
    assert.equal(parsed.success, true);
    const fields = readCardFields(david);
    assert.equal(fields.name, david.name);
    assert.equal(fields.role, david.role);
    assert.equal(fields.badge, "VOLUNTEER");
    assert.equal(fields.referralUrl, david.referral);
    assert.equal(fields.referralLabel, "luma.com/spacexai-b7hw?tk=12OdNw");
  });

  it("utilise le lien de l'événement quand le champ est vide", () => {
    const input = { ...david, referral: "  " };
    assert.equal(schema.safeParse(input).success, true);
    const fields = readCardFields(input);
    assert.equal(fields.referralUrl, BASE_URL);
    assert.equal(fields.referralLabel, "luma.com/spacexai-b7hw");
  });

  it("refuse un lien hors de la page de l'événement", () => {
    for (const referral of [
      "https://example.com",
      "http://luma.com/spacexai-b7hw",
      "https://luma.com/autre",
      "https://luma.com/spacexai-b7hw-evil",
      "https://user:pass@luma.com/spacexai-b7hw",
    ]) {
      const parsed = schema.safeParse({ ...david, referral });
      assert.equal(parsed.success, false, referral);
      if (!parsed.success) {
        assert.equal(cardFieldErrors(parsed.error).referral, "referral");
      }
    }
  });

  it("refuse SpaceX, SpaceXAI, official et officiel dans le nom ou le rôle", () => {
    for (const name of ["SpaceX Fan", "Équipe SpaceXAI", "official guest", "hôte officiel"]) {
      const parsed = schema.safeParse({ ...david, name });
      assert.equal(parsed.success, false, name);
      if (!parsed.success) assert.equal(cardFieldErrors(parsed.error).name, "forbidden");
    }
    const role = schema.safeParse({ ...david, role: "Official host" });
    assert.equal(role.success, false);
  });

  it("laisse passer SpaceXSI et remplace les tirets longs avant affichage", () => {
    const input = { ...david, name: "Awa  SpaceXSI—Ndongo" };
    assert.equal(schema.safeParse(input).success, true);
    assert.equal(readCardFields(input).name, "Awa SpaceXSI-Ndongo");
    assert.equal(displayText("O'Neil—Kamga"), "O\u2019Neil-Kamga");
    assert.equal(parseReferral("").ok, true);
  });

  it("reconnaît un PNG et refuse un fichier trop court", () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
    assert.equal(isPng(png), true);
    assert.equal(isPng(Uint8Array.from([0x89, 0x50, 0x4e, 0x47])), false);
  });
});

describe("texte fixe de la carte", () => {
  it("reprend la référence, sans tiret long ni formulation interdite", () => {
    const html = readFileSync("public/i-will-be-here/card-shell.html", "utf8");
    const fixed = [
      html,
      COPY.hero,
      COPY.dateLine,
      COPY.venue,
      COPY.access,
      COPY.footer,
      COPY.attendeeResume,
      COPY.volunteerResume,
    ].join("\n");
    assert.equal(/[\u2014\u2013]/.test(fixed), false);
    assert.equal(/SpaceXAI/.test(fixed), false);
    assert.equal(/official/i.test(fixed), false);
    assert.equal(/officiel/i.test(fixed), false);
    assert.equal(/SpaceX(?!SI)/.test(fixed), false);
    assert.match(html, /Saturday, December 19, 2026 · 9:30 AM to 4:00 PM/);
    assert.match(html, /Polytech Douala Amphitheater/);
    assert.match(html, /Free · Registration required/);
    assert.match(html, /SpaceXSI for Cameroon · Part of The SpaceXSI Community/);
    assert.match(html, /I will be here/);
    assert.match(html, /Meetup Douala X/);
    assert.match(html, /\/i-will-be-here\/assets\/logo-kratos-pay\.png/);
  });
});
