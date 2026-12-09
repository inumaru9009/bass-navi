// src/components/ui/ChordName.tsx
// コード名の表示はすべてこの部品を使う（組版ルールは docs/service-plan.md 6章）。
// - ♯♭ は記号文字で上付き 0.6em、和音の種類は 0.55em で少し上げる（variant="display"、大きな表示用）
// - 小さな表示（〜20px）では縮めすぎると読めないので variant="compact" を使う
// - 分数コードはベース音（実際に弾く音）に下線。bassClassName で色も付けられる

import { splitChordName, chordNameLabel } from "../../lib/chordName";

const STYLES = {
  display: {
    accidental: "text-[0.6em] relative -top-[0.55em]",
    quality: "text-[0.55em] relative -top-[0.15em] ml-[0.04em]",
  },
  compact: {
    accidental: "text-[0.85em]",
    quality: "text-[0.8em] ml-[0.04em]",
  },
} as const;

type Props = {
  name: string;
  /** display: 大きな表示（プレイモードなど）／compact: 本文サイズの表示 */
  variant?: keyof typeof STYLES;
  className?: string;
  /** 分数コードのベース音に付けるクラス（例: "text-alert"） */
  bassClassName?: string;
};

export default function ChordName({ name, variant = "display", className = "", bassClassName = "" }: Props) {
  const p = splitChordName(name);
  const st = STYLES[variant];
  if (!p.valid) return <span className={className}>{name}</span>;

  return (
    <span className={`inline-flex items-baseline leading-none ${className}`} aria-label={chordNameLabel(name)}>
      <span aria-hidden="true" className="inline-flex items-baseline">
        <span>{p.letter}</span>
        {p.accidental && <span className={st.accidental}>{p.accidental}</span>}
        {p.quality && <span className={st.quality}>{p.quality}</span>}
        {p.bass && (
          <span className={`ml-[0.06em] ${bassClassName}`}>
            /
            <span className="underline decoration-[0.08em] underline-offset-[0.12em]">
              {p.bass.letter}
              {p.bass.accidental && <span className={st.accidental}>{p.bass.accidental}</span>}
            </span>
          </span>
        )}
      </span>
    </span>
  );
}
