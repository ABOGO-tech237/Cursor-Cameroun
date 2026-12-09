export type TeamMember = {
  name: string;
  role: string;
  roleEn?: string;
};

/**
 * Rôles confirmés par Emmanuel le 9 décembre 2026.
 * Le titre d'Emmanuel est la formule de marque, en anglais, dans les deux langues.
 * Aucun rôle n'est inventé pour les volontaires dont la fonction n'a pas été précisée.
 */
export const team: readonly TeamMember[] = [
  {
    name: "Emmanuel Atangana",
    role: "Build ambassador, part of the SpaceXSI Community",
  },
  {
    name: "David Laurey KEMO TCHOUTA",
    role: "Volontaire · développeur logiciel",
    roleEn: "Volunteer · software developer",
  },
  {
    name: "Tchoyep Happi Jaina Adonai",
    role: "Volontaire",
    roleEn: "Volunteer",
  },
  {
    name: "Abdou Mandara",
    role: "Volontaire",
    roleEn: "Volunteer",
  },
];
