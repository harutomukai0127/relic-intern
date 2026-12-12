"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Card, Group, GroupColor, ID, Idea, Settings, WorkspaceData } from "./types";
import { uid, extractTags } from "./util";
import { buildSampleData } from "./sample";
import { GROUP_COLORS } from "./colors";

export type WorkspaceMode = "user" | "demo";

export interface LabPreset {
  tab: "manual" | "random" | "ai";
  cardIds: ID[];
}

interface Snapshot {
  groups: Group[];
  cards: Pick<Card, "id" | "groupId" | "x" | "y">[];
}

interface State extends WorkspaceData {
  mode: WorkspaceMode;
  stash: Partial<Record<WorkspaceMode, WorkspaceData>>;
  settings: Settings;
  /** 非永続: 画面間の受け渡し */
  labPreset: LabPreset | null;
  quickMemoOpen: boolean;
  groupUndo: Snapshot | null;

  addCard: (input: { body: string; title?: string; tags?: string[]; x?: number; y?: number }) => Card;
  updateCard: (id: ID, patch: Partial<Omit<Card, "id" | "createdAt">>) => void;
  deleteCards: (ids: ID[]) => void;
  moveCards: (moves: { id: ID; x: number; y: number }[]) => void;

  addGroup: (name: string, color?: GroupColor, cardIds?: ID[]) => Group;
  updateGroup: (id: ID, patch: Partial<Omit<Group, "id">>) => void;
  deleteGroup: (id: ID) => void;
  assignGroup: (cardIds: ID[], groupId: ID | null) => void;
  applyGroupProposal: (groups: { name: string; reason: string; cardIds: ID[] }[]) => void;
  undoGrouping: () => void;
  arrangeByGroups: () => void;

  renameTag: (from: string, to: string) => void;
  deleteTag: (tag: string) => void;

  saveIdea: (idea: Omit<Idea, "id" | "createdAt" | "updatedAt" | "favorite" | "cardSnapshots" | "note"> & { note?: string; favorite?: boolean }) => Idea;
  updateIdea: (id: ID, patch: Partial<Omit<Idea, "id" | "createdAt">>) => void;
  deleteIdea: (id: ID) => void;

  updateSettings: (patch: Partial<Settings>) => void;
  switchMode: (mode: WorkspaceMode) => void;
  resetDemo: () => void;
  importData: (data: WorkspaceData) => void;
  clearUserData: () => void;

  setLabPreset: (p: LabPreset | null) => void;
  setQuickMemoOpen: (v: boolean) => void;
}

const defaultSettings: Settings = {
  onboarded: false,
  nickname: "",
  reminderEnabled: true,
  reminderDays: 2,
  browserNotify: false,
  theme: "system",
  lastReminderAt: 0,
};

/** 新規カードを既存カードと重ならない位置に置く */
function nextPosition(cards: Card[]): { x: number; y: number } {
  if (cards.length === 0) return { x: 80, y: 80 };
  const maxY = Math.max(...cards.map((c) => c.y));
  const row = cards.filter((c) => c.y >= maxY - 40);
  const maxX = Math.max(...row.map((c) => c.x));
  if (maxX < 80 + 280 * 3) return { x: maxX + 280, y: maxY };
  return { x: 80, y: maxY + 200 };
}

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      cards: [],
      groups: [],
      ideas: [],
      mode: "user",
      stash: {},
      settings: defaultSettings,
      labPreset: null,
      quickMemoOpen: false,
      groupUndo: null,

      addCard: ({ body, title, tags, x, y }) => {
        const now = Date.now();
        const pos = x !== undefined && y !== undefined ? { x, y } : nextPosition(get().cards);
        const allTags = Array.from(new Set([...(tags ?? []), ...extractTags(body)])).filter(Boolean);
        const card: Card = {
          id: uid(),
          body: body.trim(),
          title: title?.trim() || undefined,
          tags: allTags,
          createdAt: now,
          updatedAt: now,
          groupId: null,
          ...pos,
        };
        set((s) => ({ cards: [...s.cards, card] }));
        return card;
      },
      updateCard: (id, patch) =>
        set((s) => ({
          cards: s.cards.map((c) => (c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c)),
        })),
      deleteCards: (ids) =>
        set((s) => ({ cards: s.cards.filter((c) => !ids.includes(c.id)) })),
      moveCards: (moves) =>
        set((s) => {
          const m = new Map(moves.map((v) => [v.id, v]));
          const updated = s.cards.map((c) => {
            const v = m.get(c.id);
            return v ? { ...c, x: Math.round(v.x), y: Math.round(v.y) } : c;
          });
          // 動かしたカードを配列の末尾へ（キャンバス上で手前に表示される）
          return { cards: [...updated.filter((c) => !m.has(c.id)), ...updated.filter((c) => m.has(c.id))] };
        }),

      addGroup: (name, color, cardIds = []) => {
        const used = new Set(get().groups.map((g) => g.color));
        const g: Group = {
          id: uid(),
          name: name.trim() || "新しいグループ",
          color: color ?? GROUP_COLORS.find((c) => !used.has(c)) ?? GROUP_COLORS[get().groups.length % GROUP_COLORS.length],
          createdAt: Date.now(),
        };
        set((s) => ({
          groups: [...s.groups, g],
          cards: s.cards.map((c) => (cardIds.includes(c.id) ? { ...c, groupId: g.id } : c)),
        }));
        return g;
      },
      updateGroup: (id, patch) =>
        set((s) => ({ groups: s.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) })),
      deleteGroup: (id) =>
        set((s) => ({
          groups: s.groups.filter((g) => g.id !== id),
          cards: s.cards.map((c) => (c.groupId === id ? { ...c, groupId: null } : c)),
        })),
      assignGroup: (cardIds, groupId) =>
        set((s) => ({
          cards: s.cards.map((c) => (cardIds.includes(c.id) ? { ...c, groupId } : c)),
        })),
      applyGroupProposal: (proposal) => {
        const s = get();
        const snapshot: Snapshot = {
          groups: s.groups,
          cards: s.cards.map(({ id, groupId, x, y }) => ({ id, groupId, x, y })),
        };
        const now = Date.now();
        const newGroups: Group[] = proposal.map((p, i) => ({
          id: uid(),
          name: p.name,
          reason: p.reason,
          color: GROUP_COLORS[i % GROUP_COLORS.length],
          createdAt: now,
        }));
        const assign = new Map<ID, ID>();
        proposal.forEach((p, i) => p.cardIds.forEach((cid) => assign.set(cid, newGroups[i].id)));
        set({
          groupUndo: snapshot,
          groups: newGroups,
          cards: s.cards.map((c) => ({ ...c, groupId: assign.get(c.id) ?? null })),
        });
        get().arrangeByGroups();
      },
      undoGrouping: () => {
        const snap = get().groupUndo;
        if (!snap) return;
        const m = new Map(snap.cards.map((c) => [c.id, c]));
        set((s) => ({
          groups: snap.groups,
          groupUndo: null,
          cards: s.cards.map((c) => {
            const v = m.get(c.id);
            return v ? { ...c, groupId: v.groupId, x: v.x, y: v.y } : c;
          }),
        }));
      },
      arrangeByGroups: () => {
        const { cards, groups } = get();
        const CW = 250, CH = 170, GAP = 24, COLS = 2, PAD = 60;
        const buckets: { id: ID | null; cards: Card[] }[] = [
          ...groups.map((g) => ({ id: g.id as ID | null, cards: cards.filter((c) => c.groupId === g.id) })),
          { id: null, cards: cards.filter((c) => !c.groupId || !groups.some((g) => g.id === c.groupId)) },
        ].filter((b) => b.cards.length > 0);
        const moves: { id: ID; x: number; y: number }[] = [];
        let gx = 80, gy = 100, rowH = 0;
        const maxRowWidth = 1800;
        for (const b of buckets) {
          const cols = Math.min(COLS, b.cards.length);
          const rows = Math.ceil(b.cards.length / COLS);
          const w = cols * (CW + GAP) - GAP;
          const h = rows * (CH + GAP) - GAP;
          if (gx + w > maxRowWidth && gx > 80) {
            gx = 80;
            gy += rowH + PAD + 60;
            rowH = 0;
          }
          b.cards.forEach((c, i) => {
            moves.push({ id: c.id, x: gx + (i % COLS) * (CW + GAP), y: gy + Math.floor(i / COLS) * (CH + GAP) });
          });
          gx += w + PAD + 40;
          rowH = Math.max(rowH, h);
        }
        get().moveCards(moves);
      },

      renameTag: (from, to) => {
        const t = to.trim().replace(/^[#＃]/, "");
        set((s) => ({
          cards: s.cards.map((c) =>
            c.tags.includes(from)
              ? { ...c, tags: Array.from(new Set(c.tags.map((x) => (x === from ? t : x)).filter(Boolean))) }
              : c,
          ),
        }));
      },
      deleteTag: (tag) =>
        set((s) => ({ cards: s.cards.map((c) => ({ ...c, tags: c.tags.filter((t) => t !== tag) })) })),

      saveIdea: (input) => {
        const now = Date.now();
        const cards = get().cards;
        const idea: Idea = {
          note: "",
          favorite: false,
          ...input,
          id: uid(),
          cardSnapshots: input.cardIds
            .map((id) => cards.find((c) => c.id === id))
            .filter((c): c is Card => !!c)
            .map((c) => ({ id: c.id, body: c.body })),
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ ideas: [idea, ...s.ideas] }));
        return idea;
      },
      updateIdea: (id, patch) =>
        set((s) => ({
          ideas: s.ideas.map((i) => (i.id === id ? { ...i, ...patch, updatedAt: Date.now() } : i)),
        })),
      deleteIdea: (id) => set((s) => ({ ideas: s.ideas.filter((i) => i.id !== id) })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      switchMode: (mode) => {
        const s = get();
        if (s.mode === mode) return;
        const current: WorkspaceData = { cards: s.cards, groups: s.groups, ideas: s.ideas };
        const next = s.stash[mode] ?? (mode === "demo" ? buildSampleData() : { cards: [], groups: [], ideas: [] });
        set({
          mode,
          stash: { ...s.stash, [s.mode]: current, [mode]: undefined },
          ...next,
          groupUndo: null,
          labPreset: null,
        });
      },
      resetDemo: () => {
        if (get().mode !== "demo") return;
        set({ ...buildSampleData(), groupUndo: null });
      },
      importData: (data) =>
        set({
          cards: data.cards ?? [],
          groups: data.groups ?? [],
          ideas: data.ideas ?? [],
          groupUndo: null,
        }),
      clearUserData: () => set({ cards: [], groups: [], ideas: [], groupUndo: null }),

      setLabPreset: (p) => set({ labPreset: p }),
      setQuickMemoOpen: (v) => set({ quickMemoOpen: v }),
    }),
    {
      name: "ideapool-v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        cards: s.cards,
        groups: s.groups,
        ideas: s.ideas,
        mode: s.mode,
        stash: s.stash,
        settings: s.settings,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State>;
        return { ...current, ...p, settings: { ...defaultSettings, ...(p.settings ?? {}) } };
      },
    },
  ),
);
