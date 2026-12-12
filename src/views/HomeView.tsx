"use client";

import { ArrowRight, BellRing, Dices, FlaskConical, History, Layers, Lightbulb, Shuffle, Sparkles, StickyNote, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { KnowledgeCard, QuickMemo } from "@/components/cards";
import { Button } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { Card } from "@/lib/types";
import { combinationCount, relativeTime } from "@/lib/util";

function pickBySeed<T>(arr: T[], seed: number): T | undefined {
  if (!arr.length) return undefined;
  return arr[Math.floor(seed * arr.length) % arr.length];
}

export function HomeView() {
  const router = useRouter();
  const cards = useStore((s) => s.cards);
  const ideas = useStore((s) => s.ideas);
  const settings = useStore((s) => s.settings);
  const setLabPreset = useStore((s) => s.setLabPreset);
  const [seed, setSeed] = useState(() => Math.random());
  const [seed2, setSeed2] = useState(() => Math.random());
  const [now] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState(false);

  const sorted = useMemo(() => [...cards].sort((a, b) => b.createdAt - a.createdAt), [cards]);
  const recent = sorted.slice(0, 6);
  // 再発見: 直近3枚以外の過去カード（少ない場合は全体から）
  const pastPool = sorted.length > 4 ? sorted.slice(3) : sorted;
  const resurfaced = pickBySeed(pastPool, seed);

  // 最近 × 過去 の組み合わせ
  const pair: [Card, Card] | null = useMemo(() => {
    if (sorted.length < 2) return null;
    const recentPool = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 3)));
    const a = pickBySeed(recentPool, seed2)!;
    const olderPool = sorted.filter((c) => c.id !== a.id && !recentPool.slice(0, 1).includes(c));
    const older = olderPool.length ? olderPool : sorted.filter((c) => c.id !== a.id);
    const b = pickBySeed(older.slice(Math.floor(older.length / 3)).length ? older.slice(Math.floor(older.length / 3)) : older, (seed2 * 7.31) % 1)!;
    return [a, b];
  }, [sorted, seed2]);

  const lastAt = sorted[0]?.createdAt ?? 0;
  const overdue = settings.reminderEnabled && now - lastAt > settings.reminderDays * 86400000;
  const weekCount = cards.filter((c) => now - c.createdAt < 7 * 86400000).length;
  const hour = new Date(now).getHours();
  const greet = hour < 5 ? "こんばんは" : hour < 11 ? "おはようございます" : hour < 18 ? "こんにちは" : "こんばんは";

  const goLab = (tab: "manual" | "ai", ids: string[]) => {
    setLabPreset({ tab, cardIds: ids });
    router.push("/lab");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-8 md:pt-10">
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
          {greet}
          {settings.nickname ? `、${settings.nickname}さん` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted">知識を貯める。混ぜる。ひらめく。</p>
      </div>

      {overdue && !dismissed && (
        <div className="anim-pop mb-4 flex items-start gap-3 rounded-2xl border border-[var(--g-violet-border)] bg-[var(--g-violet-bg)] px-4 py-3 text-sm text-[var(--g-violet-text)]">
          <BellRing className="mt-0.5 size-4 shrink-0" />
          <div className="flex-1">
            {cards.length === 0
              ? "最初の知識カードを記録してみましょう。今日知ったこと、気になったことを一言で。"
              : `最後の記録から${relativeTime(lastAt, now).replace("前", "")}が経ちました。最近の気づきをひとつ残しませんか？`}
          </div>
          <button aria-label="閉じる" onClick={() => setDismissed(true)} className="opacity-60 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}

      <QuickMemo />

      {/* 蓄積の可視化 */}
      <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
        <Stat icon={<StickyNote className="size-4" />} label="知識カード" value={cards.length} sub={weekCount ? `今週 +${weekCount}` : undefined} href="/pool" />
        <Stat icon={<Lightbulb className="size-4" />} label="保存したアイデア" value={ideas.length} href="/ideas" />
        <Stat
          icon={<Dices className="size-4" />}
          label="組み合わせの可能性"
          value={combinationCount(cards.length)}
          sub="2〜5枚の組み合わせ"
          href="/lab"
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* 再発見 */}
        <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <History className="size-4 text-accent" /> 過去の知識との再会
            </h2>
            <Button variant="ghost" size="sm" icon={<Shuffle className="size-3.5" />} onClick={() => setSeed(Math.random())} disabled={cards.length < 2}>
              別のカード
            </Button>
          </div>
          {resurfaced ? (
            <div key={resurfaced.id} className="anim-pop">
              <KnowledgeCard card={resurfaced} className="border-dashed !shadow-none" />
              <p className="mt-2 text-xs text-muted">{relativeTime(resurfaced.createdAt, now)}に記録した知識です。今のあなたなら、何と組み合わせますか？</p>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted">カードを記録すると、ここに過去の知識が再び現れます。</p>
          )}
        </section>

        {/* 今日の組み合わせ */}
        <section className="rounded-2xl border border-line bg-gradient-to-br from-surface to-accent-soft/60 p-4 shadow-card sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="size-4 text-accent" /> 最近 × 過去 の組み合わせ
            </h2>
            <Button variant="ghost" size="sm" icon={<Shuffle className="size-3.5" />} onClick={() => setSeed2(Math.random())} disabled={!pair}>
              引き直す
            </Button>
          </div>
          {pair ? (
            <div key={pair[0].id + pair[1].id} className="anim-pop">
              <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
                <MiniCard card={pair[0]} label="最近" now={now} />
                <div className="flex items-center text-lg font-bold text-accent">×</div>
                <MiniCard card={pair[1]} label="過去" now={now} />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => goLab("manual", [pair[0].id, pair[1].id])}>
                  自分で考える
                </Button>
                <Button size="sm" variant="primary" icon={<Sparkles className="size-3.5" />} onClick={() => goLab("ai", [pair[0].id, pair[1].id])}>
                  AIと発想する
                </Button>
              </div>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted">カードが2枚以上になると、意外な組み合わせを提案します。</p>
          )}
        </section>
      </div>

      {/* 導線 */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link
          href="/lab"
          onClick={() => setLabPreset({ tab: "ai", cardIds: [] })}
          className="group flex items-center gap-4 rounded-2xl bg-accent p-4 text-white shadow-card transition hover:bg-accent-hover sm:p-5"
        >
          <div className="flex size-11 items-center justify-center rounded-xl bg-white/15">
            <FlaskConical className="size-5" />
          </div>
          <div className="flex-1">
            <div className="font-semibold">AIとアイデアを生み出す</div>
            <div className="text-xs opacity-80">貯めた知識から事業アイデアを複数提案</div>
          </div>
          <ArrowRight className="size-5 transition group-hover:translate-x-1" />
        </Link>
        <Link href="/canvas" className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-card transition hover:border-accent sm:p-5">
          <div className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent-text">
            <Layers className="size-5" />
          </div>
          <div className="flex-1">
            <div className="font-semibold">ホワイトボードで並べる</div>
            <div className="text-xs text-muted">自由に配置・分類して吟味する</div>
          </div>
          <ArrowRight className="size-5 text-muted transition group-hover:translate-x-1" />
        </Link>
      </div>

      {/* 最近のカード */}
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">最近追加した知識カード</h2>
          <Link href="/pool" className="text-sm text-accent-text hover:underline">
            すべて見る
          </Link>
        </div>
        {recent.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((c) => (
              <KnowledgeCard key={c.id} card={c} compact />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong py-8 text-center text-sm text-muted">まだカードがありません。上のメモ欄から最初の1枚を追加しましょう。</p>
        )}
      </section>
    </div>
  );
}

function Stat({ icon, label, value, sub, href }: { icon: React.ReactNode; label: string; value: number; sub?: string; href: string }) {
  return (
    <Link href={href} className="rounded-2xl border border-line bg-surface p-3 shadow-card transition hover:border-line-strong sm:p-4">
      <div className="flex items-center gap-1.5 text-[11px] text-muted sm:text-xs">
        <span className="text-accent">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{value.toLocaleString()}</div>
      {sub && <div className="truncate text-[11px] text-subtle">{sub}</div>}
    </Link>
  );
}

function MiniCard({ card, label, now }: { card: Card; label: string; now: number }) {
  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface p-3">
      <div className="mb-1 text-[10px] font-semibold text-accent-text">
        {label}・{relativeTime(card.createdAt, now)}
      </div>
      <div className="line-clamp-4 text-[13px] leading-relaxed">{card.title ? <b>{card.title}：</b> : null}{card.body}</div>
    </div>
  );
}
