"use client";

import { ArrowRight, Blocks, Lightbulb, NotebookPen, Sparkles } from "lucide-react";
import { useState } from "react";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/util";
import { Button, inputCls } from "./ui";
import { LogoMark } from "./Logo";

const SLIDES = [
  {
    icon: Lightbulb,
    title: "アイデアは、既存の知識の新しい組み合わせから生まれる。",
    body: "ゼロから思いつく必要はありません。あなたがすでに知っていることが、アイデアの材料になります。",
  },
  {
    icon: NotebookPen,
    title: "日常で知ったこと、感じたこと、経験したことを気軽に記録しよう。",
    body: "タイトルもタグも不要。一言書いて保存するだけで、知識カードがプールに貯まります。",
  },
  {
    icon: Blocks,
    title: "知識を並べ替え、分類し、意外な組み合わせを試そう。",
    body: "ホワイトボードで自由に配置し、ランダムな組み合わせで普段は結びつかない知識を隣に並べます。",
  },
  {
    icon: Sparkles,
    title: "AIと一緒に、自分だけでは思いつかなかったアイデアを発見しよう。",
    body: "カードが少なくても、最初からAIの発想支援を使えます。",
  },
];

export function Onboarding() {
  const onboarded = useStore((s) => s.settings.onboarded);
  const update = useStore((s) => s.updateSettings);
  const switchMode = useStore((s) => s.switchMode);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  if (onboarded) return null;

  const finish = (mode: "user" | "demo") => {
    update({ onboarded: true, nickname: name.trim() });
    switchMode(mode);
  };
  const isLast = step === SLIDES.length;
  const slide = SLIDES[step];

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-bg/95 p-4 backdrop-blur-sm">
      <div className="anim-pop w-full max-w-md rounded-3xl border border-line bg-surface p-6 shadow-pop sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LogoMark className="size-7" />
            <span className="font-bold">IdeaPool</span>
          </div>
          {!isLast && (
            <button className="text-sm text-muted hover:text-ink" onClick={() => setStep(SLIDES.length)}>
              スキップ
            </button>
          )}
        </div>

        {!isLast ? (
          <div key={step} className="anim-pop min-h-60">
            <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-accent-soft text-accent-text">
              <slide.icon className="size-7" />
            </div>
            <div className="mb-1 text-xs font-semibold text-accent-text">STEP {step + 1} / 4</div>
            <h2 className="text-xl leading-snug font-bold">{slide.title}</h2>
            <p className="mt-3 text-[15px] text-muted">{slide.body}</p>
          </div>
        ) : (
          <div className="anim-pop min-h-60">
            <h2 className="text-xl font-bold">はじめましょう</h2>
            <p className="mt-1 text-sm text-muted">登録不要、ゲストとしてすぐに使えます。データはこの端末のブラウザに保存されます。</p>
            <label className="mt-5 block">
              <span className="mb-1 block text-[13px] font-medium text-muted">ニックネーム（任意）</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="例: はると" className={inputCls} />
            </label>
            <div className="mt-5 space-y-2">
              <Button variant="primary" size="lg" className="w-full" onClick={() => finish("user")}>
                自分のメモで始める
              </Button>
              <Button variant="secondary" size="lg" className="w-full" onClick={() => finish("demo")}>
                サンプルデータで体験する
              </Button>
              <p className="pt-1 text-center text-xs text-subtle">体験モードのデータはあなたのデータとは別に保存され、設定からいつでも切り替えられます。</p>
            </div>
          </div>
        )}

        {!isLast && (
          <div className="mt-6 flex items-center justify-between">
            <div className="flex gap-1.5">
              {SLIDES.map((_, i) => (
                <span key={i} className={cn("h-1.5 rounded-full transition-all", i === step ? "w-6 bg-accent" : "w-1.5 bg-line-strong")} />
              ))}
            </div>
            <div className="flex gap-2">
              {step > 0 && (
                <Button variant="ghost" onClick={() => setStep(step - 1)}>
                  戻る
                </Button>
              )}
              <Button variant="primary" onClick={() => setStep(step + 1)}>
                次へ <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
