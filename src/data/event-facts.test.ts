import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  eventsFromCatalog,
  normalizeEvent,
  planEventSync,
  statusFromDates,
  type Event,
} from "./event-facts";

const NOW = new Date("2026-12-09T12:00:00Z");

describe("statut déduit de la date", () => {
  it("classe passé, en cours et à venir à l'heure de Douala", () => {
    assert.equal(statusFromDates("2026-07-18", "2026-07-18", NOW), "past");
    assert.equal(statusFromDates("2026-12-09", "2026-12-09", NOW), "ongoing");
    assert.equal(statusFromDates("2026-12-19", "2026-12-19", NOW), "upcoming");
    assert.equal(statusFromDates("2026-07-15", "2026-07-16", NOW), "past");
  });

  it("ignore un statut saisi qui contredit la date et retire le compteur", () => {
    const event = normalizeEvent(
      {
        slug: "exemple",
        name: "Exemple",
        shortDescription: "Une description assez longue.",
        city: "Douala",
        dateISO: "2026-06-10",
        startDateISO: "2026-06-10",
        endDateISO: "2026-06-10",
        status: "upcoming",
        participants: 100,
      } as Partial<Event> & { participants?: number },
      NOW,
    );
    assert.equal(event.status, "past");
    assert.equal("participants" in event, false);
  });
});

describe("catalogue", () => {
  const events = eventsFromCatalog(NOW);
  const bySlug = new Map(events.map((event) => [event.slug, event]));

  it("retire le café non confirmé et aligne les dates sourcées", () => {
    assert.equal(bySlug.has("cafe-cursor-yaounde-01"), false);
    assert.equal(bySlug.get("cafe-cursor-yaounde-00")?.startDateISO, "2026-04-18");
    assert.equal(bySlug.get("cafe-cursor-douala-01")?.startDateISO, "2026-09-19");
    assert.equal(bySlug.get("cafe-cursor-douala-01")?.venue, "Terrific Coffee, Bonamoussadi");
    assert.equal(bySlug.get("cursor-hackathon-00")?.endDateISO, "2026-06-04");
    assert.equal(bySlug.get("cursor-meetup-yaounde")?.status, "past");
    assert.equal(bySlug.get("grok-bot-meetup-yaounde")?.startDateISO, "2026-09-10");
    assert.equal(bySlug.get("grok-bot-meetup-douala")?.status, "upcoming");
    assert.equal(bySlug.get("grok-bot-meetup-douala")?.lumaUrl, "https://luma.com/spacexai-b7hw");
    assert.ok((bySlug.get("grok-bot-meetup-douala")?.program?.length ?? 0) >= 10);
    assert.equal(bySlug.get("mini-hackathon-1")?.countInTotals, false);
  });

  it("n'a pas deux fois le même slug", () => {
    assert.equal(bySlug.size, events.length);
  });
});

describe("plan de synchro", () => {
  it("ne supprime que le slug retiré et laisse le reste", () => {
    const plan = planEventSync(
      ["cafe-cursor-douala-01", "grok-bot-meetup-douala"],
      ["cafe-cursor-douala-01", "cafe-cursor-yaounde-01", "ajoute-a-la-main"],
    );
    assert.deepEqual(plan.removals, ["cafe-cursor-yaounde-01"]);
    assert.deepEqual(plan.untouched, ["ajoute-a-la-main"]);
    assert.deepEqual(plan.upserts, ["cafe-cursor-douala-01", "grok-bot-meetup-douala"]);
  });

  it("en dry-run, ne marque aucune suppression tant que la base n'est pas lue", () => {
    const plan = planEventSync(["grok-bot-meetup-douala"], null);
    assert.deepEqual(plan.removals, []);
    assert.ok(plan.retired.includes("cafe-cursor-yaounde-01"));
  });
});
