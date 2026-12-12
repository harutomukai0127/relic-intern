"use client";

import {
  FlaskConical,
  FolderPlus,
  LayoutGrid,
  Maximize,
  Minus,
  MousePointer2,
  PanelRight,
  Plus,
  Sparkles,
  SquareDashedMousePointer,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CardEditor } from "@/components/cards";
import { GroupPanel } from "@/components/GroupPanel";
import { AiGroupDialog } from "@/components/AiGroupDialog";
import { Button, IconButton, inputCls, toast } from "@/components/ui";
import { groupStyle } from "@/lib/colors";
import { useStore } from "@/lib/store";
import type { Card } from "@/lib/types";
import { cn } from "@/lib/util";

export const CW = 230;
export const CH = 150;
const PAD = 18;
const MIN_K = 0.2;
const MAX_K = 2.5;

type View = { x: number; y: number; k: number };
type Pt = { x: number; y: number };
type Rect = { x1: number; y1: number; x2: number; y2: number };

type Gesture =
  | { kind: "none" }
  | { kind: "pan"; start: Pt; view0: View; moved: boolean }
  | { kind: "drag"; ids: string[]; start: Pt; moved: boolean; cardId: string | null; toggle: boolean }
  | { kind: "marquee"; startWorld: Pt; additive: string[]; moved: boolean }
  | { kind: "pinch"; dist0: number; center0: Pt; view0: View };

const VIEW_KEY = "ideapool-canvas-view";

function loadView(): View {
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) ?? "");
    if (typeof v?.x === "number" && typeof v?.k === "number") return v;
  } catch {}
  return { x: 0, y: 0, k: 0.85 };
}

export function CanvasView() {
  const router = useRouter();
  const cards = useStore((s) => s.cards);
  const groups = useStore((s) => s.groups);
  const moveCards = useStore((s) => s.moveCards);
  const assignGroup = useStore((s) => s.assignGroup);
  const addGroup = useStore((s) => s.addGroup);
  const deleteCards = useStore((s) => s.deleteCards);
  const arrangeByGroups = useStore((s) => s.arrangeByGroups);
  const groupUndo = useStore((s) => s.groupUndo);
  const undoGrouping = useStore((s) => s.undoGrouping);
  const setLabPreset = useStore((s) => s.setLabPreset);

  const boxRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>(loadView);
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
    const t = setTimeout(() => localStorage.setItem(VIEW_KEY, JSON.stringify(view)), 300);
    return () => clearTimeout(t);
  }, [view]);

  const [selected, setSelected] = useState<string[]>([]);
  const [selectMode, setSelectMode] = useState(false);
  const [drag, setDrag] = useState<{ ids: string[]; dx: number; dy: number } | null>(null);
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const [editing, setEditing] = useState<Card | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [newPos, setNewPos] = useState<Pt | undefined>();
  const [panelOpen, setPanelOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState<string | null>(null);

  const pointers = useRef(new Map<number, Pt>());
  const gesture = useRef<Gesture>({ kind: "none" });
  const lastTap = useRef<{ id: string; t: number } | null>(null);

  const toWorld = useCallback((p: Pt): Pt => {
    const r = boxRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (p.x - r.left - v.x) / v.k, y: (p.y - r.top - v.y) / v.k };
  }, []);

  const posOf = useCallback(
    (c: Card): Pt => (drag && drag.ids.includes(c.id) ? { x: c.x + drag.dx, y: c.y + drag.dy } : { x: c.x, y: c.y }),
    [drag],
  );

  /** グループ領域（所属カードの外接矩形） */
  const regions = useMemo(() => {
    return groups
      .map((g) => {
        const members = cards.filter((c) => c.groupId === g.id);
        if (!members.length) return null;
        const ps = members.map(posOf);
        return {
          group: g,
          count: members.length,
          rect: {
            x1: Math.min(...ps.map((p) => p.x)) - PAD,
            y1: Math.min(...ps.map((p) => p.y)) - PAD - 26,
            x2: Math.max(...ps.map((p) => p.x)) + CW + PAD,
            y2: Math.max(...ps.map((p) => p.y)) + CH + PAD,
          },
        };
      })
      .filter((r): r is NonNullable<typeof r> => !!r);
  }, [groups, cards, posOf]);

  /* ---------- ズーム ---------- */
  const zoomAt = useCallback((screen: Pt, nextK: number) => {
    const r = boxRef.current!.getBoundingClientRect();
    setView((v) => {
      const k = Math.min(MAX_K, Math.max(MIN_K, nextK));
      const wx = (screen.x - r.left - v.x) / v.k;
      const wy = (screen.y - r.top - v.y) / v.k;
      return { k, x: screen.x - r.left - wx * k, y: screen.y - r.top - wy * k };
    });
  }, []);
  const zoomCenter = (factor: number) => {
    const r = boxRef.current!.getBoundingClientRect();
    zoomAt({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, viewRef.current.k * factor);
  };
  const fit = useCallback(() => {
    const el = boxRef.current;
    if (!el || !cards.length) {
      setView({ x: 40, y: 40, k: 0.85 });
      return;
    }
    const r = el.getBoundingClientRect();
    const x1 = Math.min(...cards.map((c) => c.x)) - 60;
    const y1 = Math.min(...cards.map((c) => c.y)) - 80;
    const x2 = Math.max(...cards.map((c) => c.x)) + CW + 60;
    const y2 = Math.max(...cards.map((c) => c.y)) + CH + 60;
    const k = Math.min(1.2, Math.max(MIN_K, Math.min(r.width / (x2 - x1), (r.height - 70) / (y2 - y1))));
    setView({ k, x: (r.width - (x2 - x1) * k) / 2 - x1 * k, y: 60 + (r.height - 70 - (y2 - y1) * k) / 2 - y1 * k });
  }, [cards]);

  // 初回: 保存されたビューが無ければ全体表示
  useEffect(() => {
    if (!localStorage.getItem(VIEW_KEY)) fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ホイール（非passive）: Ctrl/⌘ + ホイール or トラックパッドのピンチでズーム、通常はパン
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        zoomAt({ x: e.clientX, y: e.clientY }, viewRef.current.k * Math.exp(-e.deltaY * 0.01));
      } else {
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // キーボード
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selected.length) {
        if (confirm(`${selected.length}枚のカードを削除しますか？`)) {
          deleteCards(selected);
          setSelected([]);
        }
      } else if (e.key === "Escape") setSelected([]);
      else if ((e.metaKey || e.ctrlKey) && e.key === "a") {
        e.preventDefault();
        setSelected(cards.map((c) => c.id));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, cards, deleteCards]);

  /* ---------- ポインター操作（マウス・タッチ共通） ---------- */
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("[data-ui]")) return;
    if (e.button !== 0 && e.pointerType === "mouse") {
      if (e.button === 1) {
        // 中ボタン: パン
        gesture.current = { kind: "pan", start: { x: e.clientX, y: e.clientY }, view0: viewRef.current, moved: true };
        boxRef.current!.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      return;
    }
    boxRef.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2) {
      // ピンチ開始（進行中のドラッグは確定させずに破棄）
      setDrag(null);
      setMarquee(null);
      const [a, b] = Array.from(pointers.current.values());
      gesture.current = {
        kind: "pinch",
        dist0: Math.hypot(a.x - b.x, a.y - b.y),
        center0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
        view0: viewRef.current,
      };
      return;
    }
    if (pointers.current.size > 2) return;

    const target = e.target as HTMLElement;
    const cardEl = target.closest<HTMLElement>("[data-card-id]");
    const groupEl = target.closest<HTMLElement>("[data-group-label]");
    const additive = e.shiftKey || e.metaKey || e.ctrlKey || selectMode;
    const start = { x: e.clientX, y: e.clientY };

    if (cardEl) {
      const id = cardEl.dataset.cardId!;
      let ids: string[];
      if (additive) {
        ids = selected.includes(id) ? selected : [...selected, id];
      } else if (selected.includes(id)) {
        ids = selected;
      } else {
        ids = [id];
        setSelected([id]);
      }
      gesture.current = { kind: "drag", ids, start, moved: false, cardId: id, toggle: additive };
    } else if (groupEl) {
      const gid = groupEl.dataset.groupLabel!;
      const ids = cards.filter((c) => c.groupId === gid).map((c) => c.id);
      setSelected(ids);
      gesture.current = { kind: "drag", ids, start, moved: false, cardId: null, toggle: false };
    } else if (additive) {
      gesture.current = { kind: "marquee", startWorld: toWorld(start), additive: e.shiftKey || selectMode ? selected : [], moved: false };
    } else {
      gesture.current = { kind: "pan", start, view0: viewRef.current, moved: false };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (g.kind === "pinch") {
      const pts = Array.from(pointers.current.values());
      if (pts.length < 2) return;
      const [a, b] = pts;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const r = boxRef.current!.getBoundingClientRect();
      const k = Math.min(MAX_K, Math.max(MIN_K, (g.view0.k * dist) / g.dist0));
      const wx = (g.center0.x - r.left - g.view0.x) / g.view0.k;
      const wy = (g.center0.y - r.top - g.view0.y) / g.view0.k;
      setView({ k, x: center.x - r.left - wx * k, y: center.y - r.top - wy * k });
      return;
    }
    if (g.kind === "none") return;
    const dxs = e.clientX - ("start" in g ? g.start.x : 0);
    const dys = e.clientY - ("start" in g ? g.start.y : 0);
    if (g.kind === "pan") {
      if (Math.hypot(dxs, dys) > 3) g.moved = true;
      setView({ ...g.view0, x: g.view0.x + dxs, y: g.view0.y + dys });
    } else if (g.kind === "drag") {
      if (!g.moved && Math.hypot(dxs, dys) < 4) return;
      g.moved = true;
      const k = viewRef.current.k;
      setDrag({ ids: g.ids, dx: dxs / k, dy: dys / k });
    } else if (g.kind === "marquee") {
      const w = toWorld({ x: e.clientX, y: e.clientY });
      g.moved = true;
      const rect = {
        x1: Math.min(g.startWorld.x, w.x),
        y1: Math.min(g.startWorld.y, w.y),
        x2: Math.max(g.startWorld.x, w.x),
        y2: Math.max(g.startWorld.y, w.y),
      };
      setMarquee(rect);
      const hit = cards.filter((c) => c.x < rect.x2 && c.x + CW > rect.x1 && c.y < rect.y2 && c.y + CH > rect.y1).map((c) => c.id);
      setSelected(Array.from(new Set([...g.additive, ...hit])));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    const g = gesture.current;
    if (g.kind === "pinch") {
      // 残った指でパンを継続
      const rest = Array.from(pointers.current.values())[0];
      gesture.current = rest ? { kind: "pan", start: rest, view0: viewRef.current, moved: true } : { kind: "none" };
      return;
    }
    if (pointers.current.size > 0) return;
    gesture.current = { kind: "none" };

    if (g.kind === "drag") {
      if (g.moved && drag) {
        const moved = cards.filter((c) => g.ids.includes(c.id));
        moveCards(moved.map((c) => ({ id: c.id, x: c.x + drag.dx, y: c.y + drag.dy })));
        // ドロップ先のグループ判定（ドラッグ中のカードを除いた領域）
        if (g.cardId) {
          const lead = moved.find((c) => c.id === g.cardId)!;
          const cx = lead.x + drag.dx + CW / 2;
          const cy = lead.y + drag.dy + CH / 2;
          const target = groups.find((gr) => {
            const ms = cards.filter((c) => c.groupId === gr.id && !g.ids.includes(c.id));
            if (!ms.length) return false;
            const x1 = Math.min(...ms.map((c) => c.x)) - PAD;
            const y1 = Math.min(...ms.map((c) => c.y)) - PAD - 26;
            const x2 = Math.max(...ms.map((c) => c.x)) + CW + PAD;
            const y2 = Math.max(...ms.map((c) => c.y)) + CH + PAD;
            return cx > x1 && cx < x2 && cy > y1 && cy < y2;
          });
          if (target && moved.some((c) => c.groupId !== target.id)) {
            const prev = moved.map((c) => ({ id: c.id, groupId: c.groupId }));
            assignGroup(g.ids, target.id);
            toast(`「${target.name}」に移動しました`, {
              label: "元に戻す",
              run: () => prev.forEach((p) => assignGroup([p.id], p.groupId)),
            });
          }
        }
      } else if (!g.moved && g.cardId) {
        const id = g.cardId;
        if (g.toggle) {
          setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
        } else {
          setSelected([id]);
          const now = Date.now();
          if (lastTap.current && lastTap.current.id === id && now - lastTap.current.t < 350) {
            const c = cards.find((x) => x.id === id);
            if (c) {
              setEditing(c);
              setEditorOpen(true);
            }
            lastTap.current = null;
          } else lastTap.current = { id, t: now };
        }
      }
      setDrag(null);
    } else if (g.kind === "pan") {
      if (!g.moved) setSelected([]);
    } else if (g.kind === "marquee") {
      if (!g.moved && !selectMode) setSelected([]);
      setMarquee(null);
    }
  };

  const onDoubleClickBg = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("[data-card-id], [data-ui], [data-group-label]")) return;
    const w = toWorld({ x: e.clientX, y: e.clientY });
    setEditing(null);
    setNewPos({ x: Math.round(w.x - CW / 2), y: Math.round(w.y - CH / 2) });
    setEditorOpen(true);
  };

  const addAtCenter = () => {
    const r = boxRef.current!.getBoundingClientRect();
    const w = toWorld({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    setEditing(null);
    setNewPos({ x: Math.round(w.x - CW / 2 + (Math.random() - 0.5) * 60), y: Math.round(w.y - CH / 2 + (Math.random() - 0.5) * 60) });
    setEditorOpen(true);
  };

  const createGroupFromSelection = (name: string) => {
    const g = addGroup(name, undefined, selected);
    toast(`グループ「${g.name}」を作成しました`);
    setNewGroupName(null);
  };

  const gridSize = 24 * view.k;

  return (
    <div className="relative flex h-full">
      <div
        ref={boxRef}
        className={cn(
          "canvas-grid relative flex-1 touch-none overflow-hidden select-none",
          "active:cursor-grabbing",
          selectMode && "cursor-crosshair",
        )}
        style={{ backgroundSize: `${gridSize}px ${gridSize}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClickBg}
      >
        <div className="absolute top-0 left-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          {/* グループ領域 */}
          {regions.map(({ group: g, rect, count }) => {
            const gs = groupStyle(g.color);
            return (
              <div
                key={g.id}
                className="absolute rounded-3xl border-2 border-dashed transition-[left,top,width,height] duration-150"
                style={{ left: rect.x1, top: rect.y1, width: rect.x2 - rect.x1, height: rect.y2 - rect.y1, background: gs.bg, borderColor: gs.border, opacity: 0.85 }}
              >
                <div
                  data-group-label={g.id}
                  title="ドラッグでグループごと移動"
                  className="absolute top-2 left-3 flex max-w-[calc(100%-24px)] cursor-grab items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-semibold active:cursor-grabbing"
                  style={{ color: gs.text, background: "var(--surface)" }}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ background: gs.dot }} />
                  <span className="truncate">{g.name}</span>
                  <span className="font-normal opacity-60">{count}</span>
                </div>
              </div>
            );
          })}

          {/* カード */}
          {cards.map((c) => {
            const p = posOf(c);
            const g = groups.find((x) => x.id === c.groupId);
            const gs = g ? groupStyle(g.color) : null;
            const isSel = selected.includes(c.id);
            const dragging = drag?.ids.includes(c.id);
            return (
              <div
                key={c.id}
                data-card-id={c.id}
                className={cn(
                  "absolute flex cursor-grab flex-col overflow-hidden rounded-2xl border bg-surface p-3.5 active:cursor-grabbing",
                  dragging ? "z-20 shadow-pop" : "shadow-card transition-shadow",
                  isSel ? "border-accent ring-4 ring-accent/20" : "border-line",
                )}
                style={{
                  left: p.x,
                  top: p.y,
                  width: CW,
                  height: CH,
                  borderColor: !isSel && gs ? gs.border : undefined,
                  borderTopWidth: gs ? 4 : undefined,
                  borderTopColor: gs && !isSel ? gs.dot : undefined,
                }}
              >
                {c.title && <div className="mb-0.5 truncate text-[13.5px] font-semibold">{c.title}</div>}
                <div className={cn("text-[13px] leading-relaxed break-words", c.title ? "line-clamp-4" : "line-clamp-5")}>{c.body}</div>
                {c.tags.length > 0 && (
                  <div className="mt-auto flex gap-1 overflow-hidden pt-1">
                    {c.tags.slice(0, 3).map((t) => (
                      <span key={t} className="shrink-0 rounded-full bg-surface-2 px-1.5 text-[10.5px] text-muted">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {marquee && (
            <div
              className="absolute rounded-md border border-accent bg-accent/10"
              style={{ left: marquee.x1, top: marquee.y1, width: marquee.x2 - marquee.x1, height: marquee.y2 - marquee.y1 }}
            />
          )}
        </div>

        {cards.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-muted">
            カードがまだありません。<br />
            ダブルクリック（または ＋ ボタン）で、ここにカードを追加できます。
          </div>
        )}

        {/* ツールバー */}
        <div data-ui className="absolute top-3 left-3 flex flex-wrap items-center gap-1 rounded-2xl border border-line bg-surface/95 p-1 shadow-card backdrop-blur">
          <IconButton label="カードを追加" onClick={addAtCenter}>
            <Plus className="size-4" />
          </IconButton>
          <IconButton label={selectMode ? "選択モード（オン）：タップで複数選択・ドラッグで範囲選択" : "選択モード"} active={selectMode} onClick={() => setSelectMode((v) => !v)}>
            {selectMode ? <SquareDashedMousePointer className="size-4" /> : <MousePointer2 className="size-4" />}
          </IconButton>
          <span className="mx-0.5 h-5 w-px bg-line" />
          <IconButton label="AIで自動グループ分け" onClick={() => setAiOpen(true)} disabled={cards.length < 2}>
            <Sparkles className="size-4 text-accent" />
          </IconButton>
          <IconButton
            label="グループごとに整列"
            onClick={() => {
              arrangeByGroups();
              setTimeout(fit, 50);
            }}
            disabled={!cards.length}
          >
            <LayoutGrid className="size-4" />
          </IconButton>
          {groupUndo && (
            <IconButton
              label="直前の自動分類を取り消す"
              onClick={() => {
                undoGrouping();
                toast("自動分類を取り消しました");
              }}
            >
              <Undo2 className="size-4" />
            </IconButton>
          )}
          <span className="mx-0.5 h-5 w-px bg-line" />
          <IconButton label="グループ一覧" active={panelOpen} onClick={() => setPanelOpen((v) => !v)}>
            <PanelRight className="size-4" />
          </IconButton>
        </div>

        <div data-ui className="absolute bottom-3 left-3 flex items-center gap-0.5 rounded-2xl border border-line bg-surface/95 p-1 shadow-card backdrop-blur md:right-3 md:left-auto">
          <IconButton label="縮小" onClick={() => zoomCenter(1 / 1.2)}>
            <Minus className="size-4" />
          </IconButton>
          <button className="w-12 text-center text-xs text-muted tabular-nums" onClick={() => zoomCenter(1 / view.k)} title="100%にする">
            {Math.round(view.k * 100)}%
          </button>
          <IconButton label="拡大" onClick={() => zoomCenter(1.2)}>
            <Plus className="size-4" />
          </IconButton>
          <IconButton label="全体を表示" onClick={fit}>
            <Maximize className="size-4" />
          </IconButton>
        </div>

        <div data-ui className="pointer-events-none absolute bottom-4 left-3 hidden text-[11px] text-subtle lg:block">
          ドラッグ：移動 ／ 背景ドラッグ：スクロール ／ Shift+ドラッグ：範囲選択 ／ ⌘・Ctrl+ホイール：拡大縮小 ／ ダブルクリック：追加・編集
        </div>

        {/* 選択中アクション */}
        {selected.length > 0 && (
          <div
            data-ui
            className="anim-pop scrollbar-thin absolute right-[5.25rem] left-3 bottom-[4.25rem] flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-pop md:right-auto md:top-3 md:bottom-auto md:left-1/2 md:max-w-[calc(100%-24px)] md:-translate-x-1/2 md:flex-wrap md:justify-center md:overflow-visible [&>*]:shrink-0"
          >
            <span className="px-2 text-[13px] font-medium">{selected.length}枚</span>
            {newGroupName === null ? (
              <Button size="sm" variant="soft" icon={<FolderPlus className="size-3.5" />} onClick={() => setNewGroupName("")}>
                グループ化
              </Button>
            ) : (
              <form
                className="flex gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  createGroupFromSelection(newGroupName);
                }}
              >
                <input autoFocus value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} placeholder="グループ名" className={cn(inputCls, "h-8 w-32 py-0 text-sm")} />
                <Button size="sm" variant="primary" type="submit">
                  作成
                </Button>
              </form>
            )}
            {groups.length > 0 && (
              <select
                className={cn(inputCls, "h-8 w-auto py-0 text-xs")}
                value=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  assignGroup(selected, e.target.value === "__none" ? null : e.target.value);
                  toast("グループを変更しました");
                }}
              >
                <option value="">移動…</option>
                <option value="__none">グループから外す</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}
            <Button
              size="sm"
              variant="secondary"
              icon={<FlaskConical className="size-3.5" />}
              onClick={() => {
                setLabPreset({ tab: "manual", cardIds: selected });
                router.push("/lab");
              }}
            >
              組み合わせる
            </Button>
            <IconButton
              label="削除"
              onClick={() => {
                if (confirm(`${selected.length}枚のカードを削除しますか？`)) {
                  deleteCards(selected);
                  setSelected([]);
                }
              }}
            >
              <Trash2 className="size-4" />
            </IconButton>
            <IconButton label="選択解除" onClick={() => (setSelected([]), setNewGroupName(null))}>
              <X className="size-4" />
            </IconButton>
          </div>
        )}
      </div>

      <GroupPanel open={panelOpen} onClose={() => setPanelOpen(false)} selected={selected} onSelectGroup={(ids) => setSelected(ids)} />

      <CardEditor
        card={editing}
        open={editorOpen}
        position={editing ? undefined : newPos}
        onClose={() => {
          setEditorOpen(false);
          setEditing(null);
        }}
      />
      <AiGroupDialog
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        onApplied={() => {
          setSelected([]);
          setTimeout(fit, 60);
        }}
      />
    </div>
  );
}
