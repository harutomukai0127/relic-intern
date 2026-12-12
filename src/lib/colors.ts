import type { GroupColor } from "./types";

export const GROUP_COLORS: GroupColor[] = [
  "violet",
  "blue",
  "teal",
  "green",
  "amber",
  "orange",
  "rose",
  "slate",
];

export const COLOR_LABEL: Record<GroupColor, string> = {
  violet: "ラベンダー",
  blue: "ブルー",
  teal: "ティール",
  green: "グリーン",
  amber: "アンバー",
  orange: "オレンジ",
  rose: "ローズ",
  slate: "グレー",
};

/** CSS 変数ベース（ダークモードでも自動で切り替わる）。globals.css に定義 */
export function groupStyle(color: GroupColor | undefined) {
  const c = color ?? "slate";
  return {
    bg: `var(--g-${c}-bg)`,
    border: `var(--g-${c}-border)`,
    text: `var(--g-${c}-text)`,
    dot: `var(--g-${c}-dot)`,
  };
}
