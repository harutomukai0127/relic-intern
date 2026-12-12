"use client";

import { CheckSquare, FlaskConical, Plus, Search, Tags, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CardEditor, EditCardButton, KnowledgeCard } from "@/components/cards";
import { Button, Empty, inputCls, Modal, PageHeader, TagChip, toast } from "@/components/ui";
import { useStore } from "@/lib/store";
import type { Card } from "@/lib/types";
import { cn } from "@/lib/util";
import { groupStyle } from "@/lib/colors";

type Sort = "new" | "old" | "updated" | "title";

export function PoolView() {
  const router = useRouter();
  const cards = useStore((s) => s.cards);
  const groups = useStore((s) => s.groups);
  const deleteCards = useStore((s) => s.deleteCards);
  const assignGroup = useStore((s) => s.assignGroup);
  const setLabPreset = useStore((s) => s.setLabPreset);

  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  const [tag, setTag] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [editing, setEditing] = useState<Card | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [tagsOpen, setTagsOpen] = useState(false);

  const tagCounts = useMemo(() => {
    const m = new Map<string, number>();
    cards.forEach((c) => c.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
  }, [cards]);

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    const filtered = cards.filter(
      (c) =>
        (!k || (c.body + " " + (c.title ?? "") + " " + c.tags.join(" ")).toLowerCase().includes(k)) &&
        (!tag || c.tags.includes(tag)) &&
        (groupFilter === "all" || (groupFilter === "none" ? !c.groupId : c.groupId === groupFilter)),
    );
    const cmp: Record<Sort, (a: Card, b: Card) => number> = {
      new: (a, b) => b.createdAt - a.createdAt,
      old: (a, b) => a.createdAt - b.createdAt,
      updated: (a, b) => b.updatedAt - a.updatedAt,
      title: (a, b) => (a.title || a.body).localeCompare(b.title || b.body, "ja"),
    };
    return filtered.sort(cmp[sort]);
  }, [cards, q, tag, groupFilter, sort]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const exitSelect = () => {
    setSelectMode(false);
    setSelected([]);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-8 md:pt-10">
      <PageHeader
        title="Pool"
        subtitle={`知識の素材プール・${cards.length}枚`}
        actions={
          <>
            <Button variant="ghost" icon={<Tags className="size-4" />} onClick={() => setTagsOpen(true)}>
              タグ管理
            </Button>
            <Button variant={selectMode ? "soft" : "secondary"} icon={<CheckSquare className="size-4" />} onClick={() => (selectMode ? exitSelect() : setSelectMode(true))}>
              {selectMode ? "選択を終了" : "選択"}
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="size-4" />}
              onClick={() => {
                setEditing(null);
                setEditorOpen(true);
              }}
            >
              カードを追加
            </Button>
          </>
        }
      />

      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="本文・タイトル・タグで検索" className={cn(inputCls, "pl-9")} />
        </div>
        <div className="flex gap-2">
          <select value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} className={cn(inputCls, "w-auto text-sm")} aria-label="グループで絞り込み">
            <option value="all">すべてのグループ</option>
            <option value="none">グループなし</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className={cn(inputCls, "w-auto text-sm")} aria-label="並び替え">
            <option value="new">新しい順</option>
            <option value="old">古い順</option>
            <option value="updated">更新順</option>
            <option value="title">名前順</option>
          </select>
        </div>
      </div>

      {tagCounts.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-1.5">
          {tagCounts.slice(0, 24).map(([t, n]) => (
            <TagChip key={t} tag={`${t} ${n}`} active={tag === t} onClick={() => setTag(tag === t ? null : t)} />
          ))}
        </div>
      )}

      {cards.length === 0 ? (
        <Empty
          icon={<Plus className="size-6" />}
          title="プールはまだ空です"
          action={
            <Button variant="primary" onClick={() => setEditorOpen(true)}>
              最初のカードを追加
            </Button>
          }
        >
          本、ニュース、会話、仕事、趣味——分野を問わず、気になったことを一言ずつ貯めていきましょう。
        </Empty>
      ) : list.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted">条件に合うカードがありません。</p>
      ) : (
        <div className="columns-1 gap-3 sm:columns-2 lg:columns-3 [&>*]:mb-3 [&>*]:break-inside-avoid">
          {list.map((c) => (
            <div key={c.id} className="relative">
              <KnowledgeCard
                card={c}
                selected={selectMode && selected.includes(c.id)}
                onClick={() => {
                  if (selectMode) toggle(c.id);
                  else {
                    setEditing(c);
                    setEditorOpen(true);
                  }
                }}
              />
              {!selectMode && (
                <div className="absolute top-2 right-2 opacity-0 transition group-hover/card:opacity-100 [div:hover>&]:opacity-100">
                  <EditCardButton
                    onClick={() => {
                      setEditing(c);
                      setEditorOpen(true);
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {selectMode && (
        <div className="anim-pop fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-2xl flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-2.5 shadow-pop md:bottom-6">
          <span className="px-2 text-sm font-medium">{selected.length}枚選択</span>
          <select
            className={cn(inputCls, "h-8 w-auto py-0 text-xs")}
            value=""
            disabled={!selected.length}
            onChange={(e) => {
              const v = e.target.value;
              if (!v) return;
              assignGroup(selected, v === "__none" ? null : v);
              toast("グループを変更しました");
            }}
          >
            <option value="">グループへ移動…</option>
            <option value="__none">グループなし</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <div className="ml-auto flex gap-1.5">
            <Button
              size="sm"
              variant="danger"
              icon={<Trash2 className="size-3.5" />}
              disabled={!selected.length}
              onClick={() => {
                if (confirm(`${selected.length}枚のカードを削除しますか？`)) {
                  deleteCards(selected);
                  toast("削除しました");
                  exitSelect();
                }
              }}
            >
              削除
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon={<FlaskConical className="size-3.5" />}
              disabled={selected.length < 1}
              onClick={() => {
                setLabPreset({ tab: "manual", cardIds: selected });
                router.push("/lab");
              }}
            >
              組み合わせる
            </Button>
            <button onClick={exitSelect} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="選択を終了">
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      <CardEditor card={editing} open={editorOpen} onClose={() => setEditorOpen(false)} />
      <TagManager open={tagsOpen} onClose={() => setTagsOpen(false)} tagCounts={tagCounts} />
      {groups.length > 0 && (
        <div className="mt-8 flex flex-wrap gap-2 text-xs text-muted">
          グループ:
          {groups.map((g) => (
            <span key={g.id} className="inline-flex items-center gap-1">
              <span className="size-2 rounded-full" style={{ background: groupStyle(g.color).dot }} />
              {g.name}（{cards.filter((c) => c.groupId === g.id).length}）
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function TagManager({ open, onClose, tagCounts }: { open: boolean; onClose: () => void; tagCounts: [string, number][] }) {
  const renameTag = useStore((s) => s.renameTag);
  const deleteTag = useStore((s) => s.deleteTag);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  return (
    <Modal open={open} onClose={onClose} title="タグ管理">
      {tagCounts.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">タグはまだありません。本文に「#タグ」と書くか、カード編集で追加できます。</p>
      ) : (
        <ul className="divide-y divide-line">
          {tagCounts.map(([t, n]) => (
            <li key={t} className="flex items-center gap-2 py-2">
              {editing === t ? (
                <>
                  <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} className={cn(inputCls, "h-8 py-0 text-sm")} />
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!draft.trim()}
                    onClick={() => {
                      renameTag(t, draft);
                      setEditing(null);
                      toast("タグ名を変更しました");
                    }}
                  >
                    保存
                  </Button>
                </>
              ) : (
                <>
                  <span className="flex-1 text-sm">#{t}</span>
                  <span className="text-xs text-subtle">{n}枚</span>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditing(t);
                      setDraft(t);
                    }}
                  >
                    名前変更
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (confirm(`タグ「${t}」をすべてのカードから外しますか？（カードは削除されません）`)) deleteTag(t);
                    }}
                  >
                    削除
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
