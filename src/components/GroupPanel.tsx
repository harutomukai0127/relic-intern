"use client";

import { MousePointerClick, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { COLOR_LABEL, GROUP_COLORS, groupStyle } from "@/lib/colors";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/util";
import { Button, IconButton, Modal, toast } from "./ui";

function useIsDesktop() {
  const [d, setD] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const f = () => setD(mq.matches);
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  return d;
}

export function GroupPanel({
  open,
  onClose,
  selected,
  onSelectGroup,
}: {
  open: boolean;
  onClose: () => void;
  selected: string[];
  onSelectGroup: (ids: string[]) => void;
}) {
  const desktop = useIsDesktop();
  if (!open) return null;
  const body = <GroupList selected={selected} onSelectGroup={onSelectGroup} />;
  if (!desktop) {
    return (
      <Modal open onClose={onClose} title="グループ">
        {body}
      </Modal>
    );
  }
  return (
    <aside className="anim-fade flex w-80 shrink-0 flex-col border-l border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="text-sm font-semibold">グループ</div>
        <IconButton label="閉じる" onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto p-4">{body}</div>
    </aside>
  );
}

function GroupList({ selected, onSelectGroup }: { selected: string[]; onSelectGroup: (ids: string[]) => void }) {
  const groups = useStore((s) => s.groups);
  const cards = useStore((s) => s.cards);
  const addGroup = useStore((s) => s.addGroup);
  const updateGroup = useStore((s) => s.updateGroup);
  const deleteGroup = useStore((s) => s.deleteGroup);
  const assignGroup = useStore((s) => s.assignGroup);
  const ungrouped = cards.filter((c) => !c.groupId).length;

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted">
        カードを選んで「グループ化」するか、カードをグループの枠にドラッグすると移動できます。分類はいつでも作り直せます。
      </p>
      <Button
        size="sm"
        variant="secondary"
        className="w-full"
        icon={<Plus className="size-3.5" />}
        onClick={() => {
          const g = addGroup("新しいグループ", undefined, selected);
          toast(selected.length ? `選択中の${selected.length}枚で「${g.name}」を作成` : "空のグループを作成しました");
        }}
      >
        {selected.length ? `選択中の${selected.length}枚で新規グループ` : "新規グループ"}
      </Button>
      {groups.length === 0 && <p className="py-4 text-center text-sm text-muted">グループはまだありません</p>}
      {groups.map((g) => {
        const gs = groupStyle(g.color);
        const members = cards.filter((c) => c.groupId === g.id);
        return (
          <div key={g.id} className="rounded-2xl border p-3" style={{ borderColor: gs.border, background: gs.bg }}>
            <div className="flex items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: gs.dot }} />
              <input
                value={g.name}
                onChange={(e) => updateGroup(g.id, { name: e.target.value })}
                className="min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-sm font-semibold outline-none focus:bg-surface"
                style={{ color: gs.text }}
                aria-label="グループ名"
              />
              <span className="text-xs text-muted">{members.length}枚</span>
            </div>
            {g.reason && <p className="mt-1 text-xs text-muted">{g.reason}</p>}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  aria-label={COLOR_LABEL[c]}
                  title={COLOR_LABEL[c]}
                  onClick={() => updateGroup(g.id, { color: c })}
                  className={cn("size-5 rounded-full border-2 transition", g.color === c ? "scale-110 border-ink" : "border-transparent")}
                  style={{ background: groupStyle(c).dot }}
                />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" icon={<MousePointerClick className="size-3.5" />} onClick={() => onSelectGroup(members.map((m) => m.id))} disabled={!members.length}>
                選択
              </Button>
              {selected.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    assignGroup(selected, g.id);
                    toast(`${selected.length}枚を「${g.name}」へ移動`);
                  }}
                >
                  選択中をここへ
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                icon={<Trash2 className="size-3.5" />}
                onClick={() => {
                  if (confirm(`グループ「${g.name}」を削除しますか？（カードは残ります）`)) deleteGroup(g.id);
                }}
              >
                削除
              </Button>
            </div>
          </div>
        );
      })}
      {groups.length > 0 && <p className="text-xs text-subtle">グループなし: {ungrouped}枚</p>}
    </div>
  );
}
