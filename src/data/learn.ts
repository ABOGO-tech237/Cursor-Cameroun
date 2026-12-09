/** Parcours rédigés pour Cursor Cameroun. cursor.com/learn redirige vers ce cours Grok Build. */
export const LEARN_COURSE_URL = "https://docs.grok.com/build/agents-window/learn";

export const learnPaths = [
  { id: "model", step: "01" },
  { id: "diff", step: "02" },
  { id: "recover", step: "03" },
  { id: "cafe", step: "04" },
] as const;

export type LearnPathId = (typeof learnPaths)[number]["id"];
