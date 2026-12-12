"use client";

import { FlaskConical, Lightbulb, Search, Star, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { SOURCE_LABEL } from "@/components/ideas";
import { Badge, Button, Empty, Field, inputCls, Modal, PageHeader, Segmented, toast } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { Idea } from "@/lib/types";
import { cn, formatDateTime, relativeTime } from "@/lib/util";

type Filter = "all" | "fav" | "ai" | "mine";

export function IdeasView() {
  const ideas = useStore((s) => s.ideas);
  const updateIdea = useStore((s) => s.updateIdea);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<"new" | "updated">("new");
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return ideas
      .filter((i) => !k || [i.name, i.concept, i.problem, i.target, i.note, i.product].join(" ").toLowerCase().includes(k))
      .filter((i) =>
        filter === "fav" ? i.favorite : filter === "ai" ? i.source.startsWith("ai") : filter === "mine" ? i.source === "manual" || i.source === "random" : true,
      )
      .sort((a, b) => (sort === "new" ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
  }, [ideas, q, filter, sort]);

  const opened = ideas.find((i) => i.id === openId) ?? null;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-4 sm:px-8 md:pt-10">
      <PageHeader title="Ideas" subtitle={`アイデア保管庫・${ideas.length}件`} />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="アイデアを検索" className={cn(inputCls, "pl-9")} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "すべて" },
              { value: "fav", label: "★ お気に入り" },
              { value: "ai", label: "AI" },
              { value: "mine", label: "自分" },
            ]}
          />
          <select value={sort} onChange={(e) => setSort(e.target.value as "new" | "updated")} className={cn(inputCls, "h-9 w-auto py-0 text-sm")} aria-label="並び替え">
            <option value="new">作成順</option>
            <option value="updated">更新順</option>
          </select>
        </div>
      </div>

      {ideas.length === 0 ? (
        <Empty
          icon={<Lightbulb className="size-6" />}
          title="保存したアイデアはまだありません"
          action={
            <Link href="/lab">
              <Button variant="primary">Idea Labへ</Button>
            </Link>
          }
        >
          Idea Labで知識を組み合わせて、気になったアイデアを保存しましょう。
        </Empty>
      ) : list.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted">条件に合うアイデアがありません。</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((i) => (
            <article
              key={i.id}
              onClick={() => setOpenId(i.id)}
              className="anim-pop flex cursor-pointer flex-col rounded-2xl border border-line bg-surface p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop"
            >
              <div className="flex items-start gap-2">
                <h3 className="flex-1 leading-snug font-semibold">{i.name}</h3>
                <button
                  aria-label={i.favorite ? "お気に入りを解除" : "お気に入りに追加"}
                  onClick={(e) => {
                    e.stopPropagation();
                    updateIdea(i.id, { favorite: !i.favorite });
                  }}
                  className={cn("rounded-md p-1", i.favorite ? "text-[var(--g-amber-dot)]" : "text-subtle hover:text-ink")}
                >
                  <Star className={cn("size-4", i.favorite && "fill-current")} />
                </button>
              </div>
              {i.concept && <p className="mt-1 line-clamp-2 text-sm text-muted">{i.concept}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
                <Badge tone={i.source.startsWith("ai") ? "accent" : i.source === "demo-template" ? "warn" : "neutral"}>{SOURCE_LABEL[i.source]}</Badge>
                <span className="text-[11px] text-subtle">素材 {i.cardIds.length}枚</span>
                <span className="ml-auto text-[11px] text-subtle">{relativeTime(i.createdAt)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
      <IdeaDetail idea={opened} onClose={() => setOpenId(null)} />
    </div>
  );
}

const EDIT_FIELDS: { key: keyof Idea; label: string; rows: number; wide?: boolean }[] = [
  { key: "concept", label: "概要", rows: 2, wide: true },
  { key: "problem", label: "解決する課題", rows: 3 },
  { key: "target", label: "対象ユーザー", rows: 3 },
  { key: "value", label: "提供価値", rows: 3 },
  { key: "monetization", label: "収益化の可能性", rows: 3 },
  { key: "product", label: "プロダクト・サービスの内容", rows: 3, wide: true },
  { key: "reasoning", label: "組み合わせの理由", rows: 3, wide: true },
  { key: "addedKnowledge", label: "AIが足した外部知識", rows: 2, wide: true },
  { key: "novelty", label: "新規性・独自性の仮説", rows: 2 },
  { key: "firstValidation", label: "最初に検証すべきこと", rows: 2 },
];

function IdeaDetail({ idea, onClose }: { idea: Idea | null; onClose: () => void }) {
  return (
    <Modal open={!!idea} onClose={onClose} wide title="アイデアの詳細">
      {idea && <IdeaDetailBody key={idea.id} idea={idea} onClose={onClose} />}
    </Modal>
  );
}

function IdeaDetailBody({ idea, onClose }: { idea: Idea; onClose: () => void }) {
  const router = useRouter();
  const updateIdea = useStore((s) => s.updateIdea);
  const deleteIdea = useStore((s) => s.deleteIdea);
  const saveIdea = useStore((s) => s.saveIdea);
  const cards = useStore((s) => s.cards);
  const setLabPreset = useStore((s) => s.setLabPreset);
  const set = (k: keyof Idea) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => updateIdea(idea.id, { [k]: e.target.value });

  const linked = idea.cardIds.map((id) => {
    const c = cards.find((x) => x.id === id);
    return { id, body: c ? (c.title ? `${c.title}：` : "") + c.body : idea.cardSnapshots.find((s) => s.id === id)?.body ?? "（削除されたカード）", deleted: !c };
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Badge tone={idea.source.startsWith("ai") ? "accent" : idea.source === "demo-template" ? "warn" : "neutral"}>{SOURCE_LABEL[idea.source]}</Badge>
        作成 {formatDateTime(idea.createdAt)}・更新 {formatDateTime(idea.updatedAt)}
        <button
          onClick={() => updateIdea(idea.id, { favorite: !idea.favorite })}
          className={cn("ml-auto flex items-center gap-1 rounded-lg px-2 py-1", idea.favorite ? "bg-[var(--g-amber-bg)] text-[var(--g-amber-text)]" : "hover:bg-surface-2")}
        >
          <Star className={cn("size-3.5", idea.favorite && "fill-current")} />
          お気に入り
        </button>
      </div>
      <Field label="アイデア名">
        <input value={idea.name} onChange={set("name")} className={cn(inputCls, "text-base font-semibold")} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        {EDIT_FIELDS.filter((f) => f.key !== "addedKnowledge" || idea.addedKnowledge).map((f) => (
          <div key={f.key} className={cn(f.wide && "sm:col-span-2")}>
            <Field label={f.label}>
              <textarea value={String(idea[f.key] ?? "")} onChange={set(f.key)} rows={f.rows} className={cn(inputCls, "text-sm")} />
            </Field>
          </div>
        ))}
      </div>
      <Field label="自分の追記・発展メモ" hint="思いついたこと、調べたこと、次の一歩など">
        <textarea value={idea.note} onChange={set("note")} rows={4} className={cn(inputCls, "text-sm")} placeholder="例: 友人の研究室に聞いてみたら…" />
      </Field>
      <div>
        <div className="mb-1.5 text-[13px] font-medium text-muted">組み合わせた知識カード</div>
        {linked.length ? (
          <ul className="space-y-1.5">
            {linked.map((l) => (
              <li key={l.id} className={cn("rounded-xl border border-line px-3 py-2 text-sm", l.deleted && "text-subtle italic")}>
                {l.body}
                {l.deleted && <span className="ml-1 text-xs">（プールから削除済み）</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-subtle">なし</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Button
          variant="danger"
          size="sm"
          icon={<Trash2 className="size-3.5" />}
          onClick={() => {
            if (!confirm("このアイデアを削除しますか？")) return;
            const backup = idea;
            deleteIdea(idea.id);
            onClose();
            toast("削除しました", {
              label: "元に戻す",
              run: () => {
                const { id: _id, createdAt: _c, updatedAt: _u, cardSnapshots: _s, ...rest } = backup;
                void _id; void _c; void _u; void _s;
                saveIdea(rest);
              },
            });
          }}
        >
          削除
        </Button>
        <span className="flex-1 text-xs text-subtle">変更は自動で保存されます</span>
        <Button
          variant="soft"
          size="sm"
          icon={<FlaskConical className="size-3.5" />}
          disabled={!linked.some((l) => !l.deleted)}
          onClick={() => {
            setLabPreset({ tab: "manual", cardIds: linked.filter((l) => !l.deleted).map((l) => l.id) });
            router.push("/lab");
          }}
        >
          素材カードで発展させる
        </Button>
        <Button variant="primary" size="sm" onClick={onClose}>
          閉じる
        </Button>
      </div>
    </div>
  );
}
