export const themes = [
  "Apple",
  "Cakrawala",
  "Indigo",
  "Marina",
  "Orchid",
  "Corporate",
  "Midnight",
  "Ocean",
  "Emerald",
  "Violet",
  "Minimal",
] as const;
export type Theme = (typeof themes)[number];
export type ThemeRule = {
  scope: string;
  version: string;
  behavior: "DEFAULT" | "LOCK" | "INHERIT";
  theme: Theme;
  reason: string;
  actor: string;
  at: string;
};
export type ThemeConfig = { current: ThemeRule[]; history: ThemeRule[] };

export function resolveTheme(current: ThemeRule[], scope: string) {
  const local = current.find((r) => r.scope === scope);
  const rule =
    local && local.behavior !== "INHERIT"
      ? local
      : current.find((r) => r.scope === "*");
  return rule?.behavior === "INHERIT" ? undefined : rule;
}
