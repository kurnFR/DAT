// Legacy layers use palette names. New colours are stored as RGB hex strings.
export const palette = {
  teal: "#067862",
  red: "#bb3445",
  blue: "#195ac1",
  gold: "#f8b900",
} as const;
export function hex(value: string) {
  return Object.hasOwn(palette, value)
    ? palette[value as keyof typeof palette]
    : value;
}
export function parseHex(input: string) {
  const digits = input.trim().replace(/^#/, "");
  if (!/^(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(digits)) return null;
  return (
    "#" +
    (digits.length === 3
      ? digits
          .split("")
          .map((c) => c + c)
          .join("")
      : digits
    ).toUpperCase()
  );
}
export const maxText = 240;
export const maxLines = 8;
export const textDefaults = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  align: "left",
  list: "none",
  background: null,
} as const;
export type Point = [number, number];
