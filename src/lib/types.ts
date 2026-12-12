export type ID = string;

export interface Card {
  id: ID;
  body: string;
  title?: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  groupId: ID | null;
  x: number;
  y: number;
}

export interface Group {
  id: ID;
  name: string;
  color: GroupColor;
  reason?: string;
  createdAt: number;
}

export type GroupColor =
  | "violet"
  | "blue"
  | "teal"
  | "green"
  | "amber"
  | "orange"
  | "rose"
  | "slate";

export type IdeaSource = "manual" | "random" | "ai-internal" | "ai-external" | "demo-template";

export interface Idea {
  id: ID;
  name: string;
  concept: string;
  problem: string;
  target: string;
  value: string;
  product: string;
  monetization: string;
  reasoning: string;
  novelty: string;
  firstValidation: string;
  addedKnowledge?: string;
  note: string;
  cardIds: ID[];
  /** 生成時点のカード本文（カードが削除されても組み合わせを追えるように保持） */
  cardSnapshots: { id: ID; body: string }[];
  favorite: boolean;
  source: IdeaSource;
  createdAt: number;
  updatedAt: number;
}

export type Direction = "feasible" | "balanced" | "innovative";
export type Scale = "side" | "small" | "startup" | "any";
export type AiMode = "internal" | "external";

/** AI が返すアイデア（保存前） */
export interface GeneratedIdea {
  name: string;
  concept: string;
  problem: string;
  target: string;
  product: string;
  value: string;
  monetization: string;
  usedCardIds: ID[];
  reasoning: string;
  novelty: string;
  firstValidation: string;
  /** 外部知識拡張型で AI が足した一般知識・技術・ビジネスモデル */
  addedKnowledge: string;
}

export type GroupMethod = "field" | "problem" | "target" | "type" | "free";

export interface ProposedGroup {
  name: string;
  reason: string;
  cardIds: ID[];
}

export interface Settings {
  onboarded: boolean;
  nickname: string;
  reminderEnabled: boolean;
  reminderDays: number;
  browserNotify: boolean;
  theme: "light" | "dark" | "system";
  lastReminderAt: number;
}

export interface WorkspaceData {
  cards: Card[];
  groups: Group[];
  ideas: Idea[];
}
