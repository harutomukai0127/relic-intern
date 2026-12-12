"use client";

import { FlaskConical, Home, Layers, Lightbulb, PenLine, Plus, Settings, StickyNote } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/util";
import { QuickMemoSheet } from "./cards";
import { LogoMark } from "./Logo";
import { Onboarding } from "./Onboarding";
import { Toaster } from "./ui";

const NAV = [
  { href: "/", label: "ホーム", en: "Home", icon: Home },
  { href: "/pool", label: "プール", en: "Pool", icon: StickyNote },
  { href: "/canvas", label: "キャンバス", en: "Canvas", icon: Layers },
  { href: "/lab", label: "アイデアラボ", en: "Idea Lab", icon: FlaskConical },
  { href: "/ideas", label: "アイデア", en: "Ideas", icon: Lightbulb },
];

const noop = () => () => {};
function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}

function useThemeEffect() {
  const theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
}

/** ブラウザ通知（アプリを開いたとき・表示中のみ。サーバーからのプッシュではない） */
function useReminderNotification() {
  const settings = useStore((s) => s.settings);
  const cards = useStore((s) => s.cards);
  const update = useStore((s) => s.updateSettings);
  useEffect(() => {
    if (!settings.reminderEnabled || !settings.browserNotify) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const check = () => {
      const now = Date.now();
      const last = cards.reduce((m, c) => Math.max(m, c.createdAt), 0);
      const overdue = now - last > settings.reminderDays * 86400000;
      if (!overdue || now - settings.lastReminderAt < 20 * 3600000) return;
      const old = cards.length ? cards[Math.floor(Math.random() * cards.length)] : null;
      try {
        new Notification("IdeaPool", {
          body: old ? `最近の気づきをひとつ記録しませんか？ 以前のメモ：「${old.body.slice(0, 40)}」` : "今日知ったことを、ひとつ記録してみませんか？",
          icon: "/icon.svg",
        });
        update({ lastReminderAt: now });
      } catch {
        /* 一部のモバイルブラウザは Service Worker 経由でしか通知できない */
      }
    };
    check();
    const t = setInterval(check, 30 * 60000);
    return () => clearInterval(t);
  }, [settings.reminderEnabled, settings.browserNotify, settings.reminderDays, settings.lastReminderAt, cards, update]);
}

export function AppShell({ children }: { children: ReactNode }) {
  const mounted = useMounted();
  const pathname = usePathname();
  const mode = useStore((s) => s.mode);
  const setQuick = useStore((s) => s.setQuickMemoOpen);
  useThemeEffect();
  useReminderNotification();

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  if (!mounted) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <LogoMark className="size-10 animate-pulse" />
      </div>
    );
  }

  const isCanvas = pathname.startsWith("/canvas");
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <div className="flex min-h-dvh">
      {/* PC: サイドバー */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface px-3 py-4 md:flex">
        <Link href="/" className="mb-6 flex items-center gap-2.5 px-2">
          <LogoMark />
          <div>
            <div className="leading-tight font-bold tracking-tight">IdeaPool</div>
            <div className="text-[10.5px] leading-tight text-subtle">知識を貯める。混ぜる。ひらめく。</div>
          </div>
        </Link>
        <button
          onClick={() => setQuick(true)}
          className="mb-4 flex items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2 text-sm text-muted transition hover:border-accent hover:text-accent-text"
        >
          <PenLine className="size-4" /> クイックメモ
          <kbd className="ml-auto rounded border border-line px-1 text-[10px]">N</kbd>
        </button>
        <nav className="space-y-0.5">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                active(n.href) ? "bg-accent-soft text-accent-text" : "text-muted hover:bg-surface-2 hover:text-ink",
              )}
            >
              <n.icon className="size-[18px]" />
              {n.label}
              <span className="ml-auto text-[10px] font-normal opacity-60">{n.en}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-2">
          {mode === "demo" && (
            <Link href="/settings" className="block rounded-xl bg-[var(--g-amber-bg)] px-3 py-2 text-xs text-[var(--g-amber-text)]">
              <b>体験モード中</b>
              <br />
              サンプルデータを表示しています
            </Link>
          )}
          <Link
            href="/settings"
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium",
              active("/settings") ? "bg-accent-soft text-accent-text" : "text-muted hover:bg-surface-2 hover:text-ink",
            )}
          >
            <Settings className="size-[18px]" /> 設定
          </Link>
        </div>
      </aside>

      <main className={cn("min-w-0 flex-1", isCanvas ? "h-dvh pb-16 md:pb-0" : "pb-28 md:pb-10")}>
        {mode === "demo" && (
          <div className="flex items-center justify-center gap-2 bg-[var(--g-amber-bg)] px-3 py-1 text-xs text-[var(--g-amber-text)] md:hidden">
            体験モード（サンプルデータ）
            <Link href="/settings" className="underline">
              切替
            </Link>
          </div>
        )}
        {/* モバイル: 上部バー */}
        {!isCanvas && (
          <div className="flex items-center justify-between px-4 pt-3 md:hidden">
            <Link href="/" className="flex items-center gap-2">
              <LogoMark className="size-7" />
              <span className="font-bold">IdeaPool</span>
            </Link>
            <Link href="/settings" aria-label="設定" className="rounded-lg p-2 text-muted">
              <Settings className="size-5" />
            </Link>
          </div>
        )}
        {children}
      </main>

      {/* モバイル: 下部ナビ */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn("flex flex-col items-center gap-0.5 py-2 text-[10.5px] font-medium", active(n.href) ? "text-accent-text" : "text-subtle")}
            >
              <n.icon className="size-5" />
              {n.en}
            </Link>
          ))}
        </div>
      </nav>

      {/* モバイル: どこからでもメモ */}
      <button
        onClick={() => setQuick(true)}
        aria-label="クイックメモを追加"
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex size-14 items-center justify-center rounded-full bg-accent text-white shadow-pop transition active:scale-95 md:hidden"
      >
        <Plus className="size-6" />
      </button>

      <KeyboardShortcuts />
      <QuickMemoSheet />
      <Onboarding />
      <Toaster />
    </div>
  );
}

function KeyboardShortcuts() {
  const setQuick = useStore((s) => s.setQuickMemoOpen);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "n" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setQuick(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setQuick]);
  return null;
}
