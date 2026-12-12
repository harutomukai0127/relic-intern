"use client";

import { Check, Pencil, Search, Send, Trash2 } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import type { Card } from "@/lib/types";
import { groupStyle } from "@/lib/colors";
import { cn, relativeTime } from "@/lib/util";
import { Button, Field, inputCls, Modal, TagChip, TagInput, toast, useAutoFocus } from "./ui";

export function KnowledgeCard({
  card,
  compact,
  selected,
  onClick,
  actions,
  className,
}: {
  card: Card;
  compact?: boolean;
  selected?: boolean;
  onClick?: () => void;
  actions?: ReactNode;
  className?: string;
}) {
  const group = useStore((s) => s.groups.find((g) => g.id === card.groupId));
  const gs = group ? groupStyle(group.color) : null;
  return (
    <div
      onClick={onClick}
      className={cn(
        "group/card relative flex flex-col rounded-2xl border bg-surface p-4 shadow-card transition-all duration-150",
        onClick && "cursor-pointer hover:-translate-y-0.5 hover:shadow-pop",
        selected ? "border-accent ring-3 ring-accent/20" : "border-line",
        className,
      )}
      style={gs && !selected ? { borderColor: gs.border } : undefined}
    >
      {selected && (
        <span className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-accent text-white shadow">
          <Check className="size-3.5" />
        </span>
      )}
      {card.title && <div className="mb-1 font-semibold leading-snug">{card.title}</div>}
      <div className={cn("whitespace-pre-wrap break-words text-[14.5px] leading-relaxed", compact && "line-clamp-4")}>{card.body}</div>
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
        {group && gs && (
          <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: gs.bg, color: gs.text }}>
            <span className="size-1.5 rounded-full" style={{ background: gs.dot }} />
            {group.name}
          </span>
        )}
        {card.tags.slice(0, compact ? 3 : 10).map((t) => (
          <TagChip key={t} tag={t} />
        ))}
        <span className="ml-auto text-[11px] text-subtle">{relativeTime(card.createdAt)}</span>
      </div>
      {actions && <div className="mt-2 flex justify-end gap-1 border-t border-line pt-2">{actions}</div>}
    </div>
  );
}

export function CardEditor({
  card,
  open,
  onClose,
  position,
}: {
  card: Card | null;
  open: boolean;
  onClose: () => void;
  position?: { x: number; y: number };
}) {
  return (
    <Modal open={open} onClose={onClose} title={card ? "カードを編集" : "知識カードを追加"}>
      {open && <CardEditorBody key={card?.id ?? "new"} card={card} onClose={onClose} position={position} />}
    </Modal>
  );
}

function CardEditorBody({ card, onClose, position }: { card: Card | null; onClose: () => void; position?: { x: number; y: number } }) {
  const addCard = useStore((s) => s.addCard);
  const updateCard = useStore((s) => s.updateCard);
  const deleteCards = useStore((s) => s.deleteCards);
  const groups = useStore((s) => s.groups);
  const [body, setBody] = useState(card?.body ?? "");
  const [title, setTitle] = useState(card?.title ?? "");
  const [tags, setTags] = useState<string[]>(card?.tags ?? []);
  const [groupId, setGroupId] = useState<string>(card?.groupId ?? "");
  const ref = useAutoFocus<HTMLTextAreaElement>();

  const save = () => {
    if (!body.trim()) return;
    if (card) {
      updateCard(card.id, { body: body.trim(), title: title.trim() || undefined, tags, groupId: groupId || null });
      toast("カードを更新しました");
    } else {
      const c = addCard({ body, title, tags, ...position });
      if (groupId) updateCard(c.id, { groupId });
      toast("カードを追加しました");
    }
    onClose();
  };

  return (
    <div className="space-y-4">
      <Field label="本文" hint="必須">
        <textarea
          ref={ref}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && save()}
          rows={5}
          placeholder="知ったこと、感じたこと、経験したこと…"
          className={cn(inputCls, "resize-y")}
        />
      </Field>
      <Field label="タイトル" hint="任意">
        <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="あとで見つけやすい短い名前" />
      </Field>
      <Field label="タグ" hint="任意">
        <TagInput value={tags} onChange={setTags} />
      </Field>
      {groups.length > 0 && (
        <Field label="グループ" hint="任意">
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className={inputCls}>
            <option value="">なし</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="flex items-center justify-between gap-2 pt-1">
        {card ? (
          <Button
            variant="danger"
            size="sm"
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              if (confirm("このカードを削除しますか？")) {
                deleteCards([card.id]);
                toast("カードを削除しました");
                onClose();
              }
            }}
          >
            削除
          </Button>
        ) : (
          <span className="text-xs text-subtle">⌘/Ctrl + Enter で保存</span>
        )}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>
            キャンセル
          </Button>
          <Button variant="primary" onClick={save} disabled={!body.trim()}>
            保存
          </Button>
        </div>
      </div>
    </div>
  );
}

/** 本文だけで保存できるクイックメモ */
export function QuickMemo({ autoFocus, onSaved, placeholder }: { autoFocus?: boolean; onSaved?: () => void; placeholder?: string }) {
  const addCard = useStore((s) => s.addCard);
  const [text, setText] = useState("");
  const ref = useAutoFocus<HTMLTextAreaElement>(!!autoFocus);
  const save = () => {
    if (!text.trim()) return;
    addCard({ body: text });
    setText("");
    toast("プールに追加しました ✓");
    onSaved?.();
  };
  return (
    <div className="rounded-2xl border border-line bg-surface p-3 shadow-card transition focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15">
      <textarea
        ref={ref}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") save();
        }}
        rows={3}
        placeholder={placeholder ?? "今日知ったこと・気づいたことを一言で。#タグ も使えます"}
        className="w-full resize-none bg-transparent px-1 text-[15px] leading-relaxed outline-none placeholder:text-subtle"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="hidden text-xs text-subtle sm:inline">本文だけで保存できます（⌘/Ctrl + Enter）</span>
        <Button variant="primary" size="sm" onClick={save} disabled={!text.trim()} icon={<Send className="size-3.5" />} className="ml-auto">
          保存
        </Button>
      </div>
    </div>
  );
}

export function QuickMemoSheet() {
  const open = useStore((s) => s.quickMemoOpen);
  const setOpen = useStore((s) => s.setQuickMemoOpen);
  return (
    <Modal open={open} onClose={() => setOpen(false)} title="クイックメモ">
      <QuickMemo autoFocus onSaved={() => setOpen(false)} />
    </Modal>
  );
}

/** カードを複数選択するピッカー */
export function CardPicker({
  selected,
  onChange,
  max,
}: {
  selected: string[];
  onChange: (ids: string[]) => void;
  max?: number;
}) {
  const cards = useStore((s) => s.cards);
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return [...cards]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((c) => !k || (c.body + (c.title ?? "") + c.tags.join(" ")).toLowerCase().includes(k));
  }, [cards, q]);
  const toggle = (id: string) => {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else if (!max || selected.length < max) onChange([...selected, id]);
    else toast(`最大${max}枚まで選べます`);
  };
  return (
    <div>
      <div className="relative mb-2">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="カードを検索" className={cn(inputCls, "pl-9 text-sm")} />
      </div>
      <div className="scrollbar-thin max-h-72 space-y-1.5 overflow-y-auto pr-1">
        {list.length === 0 && <div className="py-6 text-center text-sm text-muted">カードがありません</div>}
        {list.map((c) => {
          const on = selected.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => toggle(c.id)}
              className={cn(
                "flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition",
                on ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-line-strong",
              )}
            >
              <span className={cn("mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-md border", on ? "border-accent bg-accent text-white" : "border-line-strong")}>
                {on && <Check className="size-3" />}
              </span>
              <span className="line-clamp-2">{c.title ? <b className="mr-1">{c.title}</b> : null}{c.body}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function EditCardButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={(e) => (e.stopPropagation(), onClick())} className="rounded-md p-1.5 text-subtle hover:bg-surface-2 hover:text-ink" aria-label="編集">
      <Pencil className="size-3.5" />
    </button>
  );
}
