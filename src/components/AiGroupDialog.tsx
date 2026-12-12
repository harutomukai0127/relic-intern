"use client";

import { AlertTriangle, RefreshCw, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fetchAiStatus, localGrouping, requestGrouping, type AiStatus } from "@/lib/ai-client";
import { GROUP_COLORS, groupStyle } from "@/lib/colors";
import { useStore } from "@/lib/store";
import type { GroupMethod, ProposedGroup } from "@/lib/types";
import { cardLabel, cn } from "@/lib/util";
import { Badge, Button, Modal, toast } from "./ui";

const METHODS: { value: GroupMethod; label: string; desc: string }[] = [
  { value: "field", label: "分野別", desc: "知識・技術の分野ごと" },
  { value: "problem", label: "課題別", desc: "解決したい課題ごと" },
  { value: "target", label: "ターゲット別", desc: "誰に関係する話か" },
  { value: "type", label: "情報の種類別", desc: "知識・経験・技術・課題など" },
  { value: "free", label: "AIにおまかせ", desc: "AIが独自の切り口を提案" },
];

export function AiGroupDialog({ open, onClose, onApplied }: { open: boolean; onClose: () => void; onApplied: () => void }) {
  const cards = useStore((s) => s.cards);
  const apply = useStore((s) => s.applyGroupProposal);
  const undo = useStore((s) => s.undoGrouping);
  const [method, setMethod] = useState<GroupMethod>("field");
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ overview: string; groups: ProposedGroup[]; local: boolean } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) fetchAiStatus().then(setStatus);
  }, [open]);

  const close = () => {
    abortRef.current?.abort();
    setLoading(false);
    onClose();
  };

  const run = async () => {
    setError(null);
    setResult(null);
    if (!status?.available) {
      setResult({ ...localGrouping(cards, method), local: true });
      return;
    }
    setLoading(true);
    abortRef.current = new AbortController();
    try {
      const r = await requestGrouping(cards, method, abortRef.current.signal);
      setResult({ ...r, local: false });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const moveCard = (cardId: string, to: number) => {
    if (!result) return;
    const groups = result.groups.map((g) => ({ ...g, cardIds: g.cardIds.filter((id) => id !== cardId) }));
    groups[to].cardIds.push(cardId);
    setResult({ ...result, groups: groups.filter((g) => g.cardIds.length) });
  };

  const doApply = () => {
    if (!result) return;
    apply(result.groups);
    toast("分類を適用しました", { label: "取り消す", run: undo });
    setResult(null);
    onApplied();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      wide
      title={
        <span className="flex items-center gap-2">
          <Sparkles className="size-4 text-accent" /> 自動グループ分け
        </span>
      }
      footer={
        result ? (
          <>
            <Button variant="ghost" onClick={() => setResult(null)}>
              やり直す
            </Button>
            <Button variant="primary" onClick={doApply}>
              この分類を適用
            </Button>
          </>
        ) : undefined
      }
    >
      {!result && (
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {cards.length}枚のカードを分類します。結果は適用前に確認・修正でき、適用後も取り消せます。カードの本文は変更されません。
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {METHODS.map((m) => (
              <button
                key={m.value}
                onClick={() => setMethod(m.value)}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left transition",
                  method === m.value ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong",
                )}
              >
                <div className="text-sm font-semibold">{m.label}</div>
                <div className="text-xs text-muted">{m.desc}</div>
              </button>
            ))}
          </div>
          {status && !status.available && (
            <div className="flex gap-2 rounded-xl bg-[var(--g-amber-bg)] px-3 py-2 text-xs text-[var(--g-amber-text)]">
              <AlertTriangle className="size-4 shrink-0" />
              AIが未設定のため、キーワードとタグによる簡易分類（AIではありません）を行います。AIを使うにはREADMEの手順でAPIキーを設定してください。
            </div>
          )}
          {error && <div className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</div>}
          <div className="flex justify-end">
            <Button variant="primary" onClick={run} loading={loading} icon={<Sparkles className="size-4" />}>
              {loading ? "分類中…" : status?.available === false ? "簡易分類する" : "AIで分類する"}
            </Button>
          </div>
          {loading && (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-16 rounded-xl" />
              ))}
            </div>
          )}
        </div>
      )}

      {result && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
            {result.local ? <Badge tone="warn">簡易分類（AIではありません）</Badge> : <Badge tone="accent">AIの提案</Badge>}
            <span className="text-muted">{result.overview}</span>
          </div>
          {result.groups.map((g, gi) => {
            const gs = groupStyle(GROUP_COLORS[gi % GROUP_COLORS.length]);
            return (
              <div key={gi} className="rounded-2xl border p-3" style={{ borderColor: gs.border, background: gs.bg }}>
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: gs.dot }} />
                  <input
                    value={g.name}
                    onChange={(e) => {
                      const groups = [...result.groups];
                      groups[gi] = { ...g, name: e.target.value };
                      setResult({ ...result, groups });
                    }}
                    className="min-w-0 flex-1 rounded-md bg-transparent px-1 text-sm font-semibold outline-none focus:bg-surface"
                    style={{ color: gs.text }}
                    aria-label="グループ名"
                  />
                  <button
                    aria-label="このグループを解除"
                    title="このグループを解除（カードはグループなしになります）"
                    onClick={() => setResult({ ...result, groups: result.groups.filter((_, i) => i !== gi) })}
                    className="rounded p-1 text-muted hover:bg-surface"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                <p className="mt-0.5 mb-2 text-xs text-muted">根拠：{g.reason}</p>
                <div className="space-y-1">
                  {g.cardIds.map((id) => {
                    const c = cards.find((x) => x.id === id);
                    if (!c) return null;
                    return (
                      <div key={id} className="flex items-center gap-2 rounded-lg bg-surface px-2 py-1 text-[13px]">
                        <span className="flex-1 truncate">{cardLabel(c, 60)}</span>
                        <select
                          aria-label="移動先"
                          value={gi}
                          onChange={(e) => moveCard(id, Number(e.target.value))}
                          className="max-w-28 rounded-md border border-line bg-surface px-1 text-xs text-muted"
                        >
                          {result.groups.map((gg, i) => (
                            <option key={i} value={i}>
                              {gg.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <Button variant="ghost" size="sm" icon={<RefreshCw className="size-3.5" />} onClick={run} loading={loading}>
            同じ方法でもう一度
          </Button>
        </div>
      )}
    </Modal>
  );
}
