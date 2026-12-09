import type { CityPoint } from "@/components/CameroonMap";

/** Objectifs 2026 inchangés. Les valeurs courantes se calculent depuis les événements. */
export const GOAL_TARGETS_2026 = {
  cities: 6,
  events: 18,
} as const;

export const CITY_POINTS: CityPoint[] = [
  {
    id: "yaounde",
    name: "Yaoundé",
    region: "Centre",
    kind: "active",
    events: 0,
  },
  {
    id: "douala",
    name: "Douala",
    region: "Littoral",
    kind: "active",
    events: 0,
  },
  {
    id: "buea",
    name: "Buea",
    region: "Sud-Ouest",
    kind: "target",
    events: 0,
  },
  {
    id: "bamenda",
    name: "Bamenda",
    region: "Nord-Ouest",
    kind: "target",
    events: 0,
  },
  {
    id: "bafoussam",
    name: "Bafoussam",
    region: "Ouest",
    kind: "target",
    events: 0,
  },
  {
    id: "garoua",
    name: "Garoua",
    region: "Nord",
    kind: "target",
    events: 0,
  },
  {
    id: "maroua",
    name: "Maroua",
    region: "Extrême-Nord",
    kind: "target",
    events: 0,
  },
  {
    id: "ngaoundere",
    name: "Ngaoundéré",
    region: "Adamaoua",
    kind: "target",
    events: 0,
  },
  {
    id: "bertoua",
    name: "Bertoua",
    region: "Est",
    kind: "target",
    events: 0,
  },
  {
    id: "ebolowa",
    name: "Ebolowa",
    region: "Sud",
    kind: "target",
    events: 0,
  },
];

/** Nombre d'événements comptés par ville. Les effectifs par ville ne sont pas affichés. */
export function cityPointsForEvents(
  events: readonly { city: string; countInTotals?: boolean }[],
): CityPoint[] {
  return CITY_POINTS.map((point) => ({
    ...point,
    events: events.filter((event) => event.countInTotals !== false && event.city === point.name)
      .length,
  }));
}
