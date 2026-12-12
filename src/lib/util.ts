export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickRandom<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, Math.min(n, arr.length));
}

/** 本文から #タグ を抽出し、本文からは取り除かない */
export function extractTags(text: string): string[] {
  const m = text.match(/[#＃]([^\s#＃、。,.!?！？]+)/g) ?? [];
  return Array.from(new Set(m.map((t) => t.slice(1))));
}

export function cardLabel(c: { title?: string; body: string }, max = 40): string {
  const t = (c.title?.trim() || c.body.trim()).replace(/\s+/g, " ");
  return t.length > max ? t.slice(0, max) + "…" : t;
}

export function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatDateTime(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function relativeTime(ts: number, now = Date.now()): string {
  const diff = Math.max(0, now - ts);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "たった今";
  if (min < 60) return `${min}分前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}時間前`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}日前`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}か月前`;
  return `${Math.floor(mo / 12)}年前`;
}

/** n 枚から 2〜5 枚を選ぶ組み合わせの総数 */
export function combinationCount(n: number): number {
  let total = 0;
  for (let k = 2; k <= 5; k++) {
    if (n < k) break;
    let c = 1;
    for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1);
    total += Math.round(c);
  }
  return total;
}

export function cn(...xs: (string | false | null | undefined)[]): string {
  return xs.filter(Boolean).join(" ");
}
