"use client";

import { Bell, Database, Download, FlaskRound, Info, Moon, RotateCcw, Sparkles, Upload, User } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Badge, Button, inputCls, PageHeader, Segmented, Switch, toast } from "@/components/ui";
import { fetchAiStatus, type AiStatus } from "@/lib/ai-client";
import { useStore } from "@/lib/store";
import type { Card, Group, Idea } from "@/lib/types";
import { cn } from "@/lib/util";

export function SettingsView() {
  const settings = useStore((s) => s.settings);
  const update = useStore((s) => s.updateSettings);
  const mode = useStore((s) => s.mode);
  const switchMode = useStore((s) => s.switchMode);
  const resetDemo = useStore((s) => s.resetDemo);
  const importData = useStore((s) => s.importData);
  const clearUserData = useStore((s) => s.clearUserData);
  const cards = useStore((s) => s.cards);
  const groups = useStore((s) => s.groups);
  const ideas = useStore((s) => s.ideas);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchAiStatus(true).then(setAi);
  }, []);

  const toggleBrowserNotify = async (on: boolean) => {
    if (!on) return update({ browserNotify: false });
    if (perm === "unsupported") return toast("このブラウザは通知に対応していません");
    let p: NotificationPermission = Notification.permission;
    if (p === "default") p = await Notification.requestPermission();
    setPerm(p);
    if (p === "granted") {
      update({ browserNotify: true, lastReminderAt: 0 });
      new Notification("IdeaPool", { body: "通知をオンにしました。記録が空いたときにお知らせします。", icon: "/icon.svg" });
    } else toast("通知が許可されませんでした。ブラウザの設定を確認してください");
  };

  const exportData = () => {
    const data = { app: "IdeaPool", version: 1, exportedAt: new Date().toISOString(), mode, cards, groups, ideas };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = `ideapool-${mode === "demo" ? "demo-" : ""}${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("エクスポートしました");
  };

  const onImport = async (file: File) => {
    try {
      const json = JSON.parse(await file.text()) as { cards?: Partial<Card>[]; groups?: Group[]; ideas?: Partial<Idea>[] };
      if (!Array.isArray(json.cards) || !Array.isArray(json.ideas)) throw new Error("形式が違います");
      const valid = json.cards.every((c) => typeof c?.id === "string" && typeof c?.body === "string");
      if (!valid) throw new Error("カードの形式が違います");
      if (!confirm(`カード${json.cards.length}枚・アイデア${json.ideas.length}件を読み込みます。現在の${mode === "demo" ? "体験モードの" : ""}データは置き換えられます。よろしいですか？`)) return;
      importData({
        cards: json.cards.map((c, n) => ({ tags: [], groupId: null, x: 80 + (n % 4) * 280, y: 80 + Math.floor(n / 4) * 200, createdAt: Date.now(), updatedAt: Date.now(), ...c }) as Card),
        groups: json.groups ?? [],
        ideas: json.ideas.map((i) => ({ cardIds: [], cardSnapshots: [], note: "", favorite: false, source: "manual", createdAt: Date.now(), updatedAt: Date.now(), ...i }) as Idea),
      });
      toast("インポートしました");
    } catch (e) {
      toast(`読み込めませんでした：${(e as Error).message}`);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 sm:px-8 md:pt-10">
      <PageHeader title="設定" />
      <div className="space-y-4">
        <Section icon={<User className="size-4" />} title="プロフィール">
          <Row label="ニックネーム" desc="ホーム画面のあいさつに使います（任意）。アカウント登録は不要です。">
            <input value={settings.nickname} onChange={(e) => update({ nickname: e.target.value })} className={cn(inputCls, "w-44 text-sm")} placeholder="ゲスト" />
          </Row>
        </Section>

        <Section icon={<FlaskRound className="size-4" />} title="データの切り替え（体験モード）">
          <Row
            label="表示中のデータ"
            desc="体験モードではサンプルの知識カードで操作を試せます。あなたのデータとは別に保存され、切り替えても失われません。"
          >
            <Segmented
              value={mode}
              onChange={(m) => {
                switchMode(m);
                toast(m === "demo" ? "体験モードに切り替えました" : "あなたのデータに戻しました");
              }}
              options={[
                { value: "user", label: "自分のデータ" },
                { value: "demo", label: "体験モード" },
              ]}
            />
          </Row>
          {mode === "demo" && (
            <Row label="体験データをリセット" desc="サンプルカードを初期状態に戻します。">
              <Button size="sm" variant="secondary" icon={<RotateCcw className="size-3.5" />} onClick={() => confirm("体験データを初期状態に戻しますか？") && (resetDemo(), toast("リセットしました"))}>
                リセット
              </Button>
            </Row>
          )}
        </Section>

        <Section icon={<Bell className="size-4" />} title="通知・リマインダー">
          <Row label="記録リマインダー" desc="しばらく記録していないとき、ホーム画面にやさしくお知らせします。">
            <Switch label="記録リマインダー" checked={settings.reminderEnabled} onChange={(v) => update({ reminderEnabled: v })} />
          </Row>
          <Row label="お知らせまでの日数" desc="最後の記録からこの日数が経つとお知らせします。">
            <Segmented
              size="sm"
              value={settings.reminderDays}
              onChange={(v) => update({ reminderDays: v })}
              options={[1, 2, 3, 7].map((d) => ({ value: d, label: `${d}日` }))}
            />
          </Row>
          <Row
            label="ブラウザ通知"
            desc={
              perm === "unsupported"
                ? "このブラウザは通知に対応していません。"
                : perm === "denied"
                  ? "通知がブロックされています。ブラウザのサイト設定から許可してください。"
                  : "IdeaPoolを開いている間（タブがバックグラウンドでも）に、ブラウザの通知でお知らせします。アプリを閉じている間のプッシュ通知には未対応です。"
            }
          >
            <Switch label="ブラウザ通知" checked={settings.browserNotify && perm === "granted"} onChange={toggleBrowserNotify} />
          </Row>
        </Section>

        <Section icon={<Moon className="size-4" />} title="表示">
          <Row label="テーマ">
            <Segmented
              size="sm"
              value={settings.theme}
              onChange={(v) => update({ theme: v })}
              options={[
                { value: "system", label: "自動" },
                { value: "light", label: "ライト" },
                { value: "dark", label: "ダーク" },
              ]}
            />
          </Row>
        </Section>

        <Section icon={<Sparkles className="size-4" />} title="AI">
          <Row
            label="AIの接続状態"
            desc={
              ai?.available
                ? `サーバーでAIが有効です（モデル: ${ai.model}）。APIキーはサーバーの環境変数で管理され、ブラウザには送られません。`
                : "サーバーの環境変数 ANTHROPIC_API_KEY が未設定です。設定方法はREADMEをご覧ください。未設定でもAI以外の機能はすべて使えます。"
            }
          >
            {ai === null ? <Badge>確認中</Badge> : ai.available ? <Badge tone="accent">接続済み</Badge> : <Badge tone="warn">未設定</Badge>}
          </Row>
        </Section>

        <Section icon={<Database className="size-4" />} title="データ">
          <Row label="保存場所" desc="データはこの端末のブラウザ（localStorage）に保存されます。ブラウザのデータを消去すると失われるため、定期的なエクスポートをおすすめします。">
            <span className="text-xs whitespace-nowrap text-muted">
              カード{cards.length}・アイデア{ideas.length}
            </span>
          </Row>
          <Row label="エクスポート / インポート" desc="JSONファイルで保存・復元できます。">
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" icon={<Download className="size-3.5" />} onClick={exportData}>
                書き出し
              </Button>
              <Button size="sm" variant="secondary" icon={<Upload className="size-3.5" />} onClick={() => fileRef.current?.click()}>
                読み込み
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImport(f);
                  e.target.value = "";
                }}
              />
            </div>
          </Row>
          <Row label="チュートリアル" desc="はじめに表示される操作紹介をもう一度見ます。">
            <Button size="sm" variant="secondary" onClick={() => update({ onboarded: false })}>
              もう一度見る
            </Button>
          </Row>
          <Row label={mode === "demo" ? "体験データを空にする" : "すべてのデータを削除"} desc="カード・グループ・アイデアを削除します。元に戻せません。">
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                if (confirm("本当に削除しますか？この操作は元に戻せません。")) {
                  clearUserData();
                  toast("削除しました");
                }
              }}
            >
              削除
            </Button>
          </Row>
        </Section>

        <Section icon={<Info className="size-4" />} title="IdeaPoolについて">
          <p className="text-sm leading-relaxed text-muted">
            「アイデアとは既存の要素の新しい組み合わせ以外の何ものでもない」——ジェームス・W・ヤング『アイデアのつくり方』。
            IdeaPoolは <b>収集 → 吟味・再構成 → 熟成 → 発見</b> のうち、特に収集と組み合わせを支援し、過去の知識との再会やAIの提案で「発見」の機会を増やします。
          </p>
        </Section>
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <span className="text-accent">{icon}</span>
        {title}
      </h2>
      <div className="divide-y divide-line">{children}</div>
    </section>
  );
}

function Row({ label, desc, children }: { label: string; desc?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        {desc && <div className="mt-0.5 text-xs leading-relaxed text-muted">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
