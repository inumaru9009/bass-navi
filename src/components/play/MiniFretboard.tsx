// src/components/play/MiniFretboard.tsx
// 今の音（●）と次の音（○）だけを示す小さな指板図。仕様は docs/service-plan.md 6章。
// 上から G・D・A・E（TAB譜と同じ並び）。

import type { RootPosition } from "../../lib/play/rootPosition";
import { STRING_NAMES, type BassString } from "../../lib/music/theory";

type Props = {
  current: RootPosition | null;
  next: RootPosition | null;
};

const STRINGS: BassString[] = [1, 2, 3, 4];
const STRING_WIDTH: Record<BassString, number> = { 1: 1, 2: 1.5, 3: 2, 4: 2.5 };
const INLAYS = new Set([3, 5, 7, 9, 12]);

const LABEL_W = 22;
const OPEN_W = 30;
const FRET_W = 56;
const STR_GAP = 24;
const TOP = 16;
const DOT_R = 13;

export default function MiniFretboard({ current, next }: Props) {
  const frets = [current?.fret, next?.fret].filter((f): f is number => f !== undefined);
  if (frets.length === 0) return null;

  const lo = Math.min(...frets);
  const hi = Math.max(...frets);
  // 今と次が両方入る、最低4フレット幅の窓
  const start = Math.max(0, Math.min(lo, hi - 3));
  const end = Math.max(start + 3, hi);
  const hasOpen = start === 0;
  const firstFret = hasOpen ? 1 : start;

  const boardLeft = LABEL_W + (hasOpen ? OPEN_W : 0);
  const cellCount = end - firstFret + 1;
  const width = boardLeft + cellCount * FRET_W + 8;
  const boardBottom = TOP + STR_GAP * 3;
  const height = boardBottom + 36;

  const strY = (s: BassString) => TOP + (s - 1) * STR_GAP;
  const fretX = (f: number) =>
    f === 0 ? LABEL_W + OPEN_W / 2 : boardLeft + (f - firstFret + 0.5) * FRET_W;

  const same = current && next && current.string === next.string && current.fret === next.fret;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-full"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={[
        current && `今: ${STRING_NAMES[current.string]}弦${current.fret}フレット`,
        next && `次: ${STRING_NAMES[next.string]}弦${next.fret}フレット`,
      ].filter(Boolean).join("、")}
    >
      <defs>
        <marker id="mf-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--color-ink-2)" />
        </marker>
      </defs>

      {/* ポジションマーク */}
      {Array.from({ length: cellCount }, (_, i) => firstFret + i)
        .filter(f => INLAYS.has(f))
        .map(f => (
          <circle key={`in${f}`} cx={fretX(f)} cy={(strY(2) + strY(3)) / 2} r={4} fill="var(--color-surface)" />
        ))}

      {/* 弦 */}
      {STRINGS.map(s => (
        <g key={s}>
          <text x={LABEL_W / 2} y={strY(s) + 5} fontSize={14} textAnchor="middle" fill="var(--color-ink-2)">
            {STRING_NAMES[s]}
          </text>
          <line
            x1={LABEL_W + (hasOpen ? 4 : 0)} y1={strY(s)} x2={width - 4} y2={strY(s)}
            stroke="var(--color-fretboard-string)" strokeWidth={STRING_WIDTH[s]}
          />
        </g>
      ))}

      {/* フレット線（0を含むときはナットを太く） */}
      {Array.from({ length: cellCount + 1 }, (_, i) => firstFret - 1 + i).map(f => (
        <line
          key={`f${f}`}
          x1={boardLeft + (f - firstFret + 1) * FRET_W} y1={TOP - 6}
          x2={boardLeft + (f - firstFret + 1) * FRET_W} y2={boardBottom + 6}
          stroke="var(--color-fretboard-string)"
          strokeWidth={f === 0 ? 4 : 1}
        />
      ))}

      {/* フレット番号 */}
      {(hasOpen ? [0] : []).concat(Array.from({ length: cellCount }, (_, i) => firstFret + i)).map(f => (
        <text key={`n${f}`} x={fretX(f)} y={boardBottom + 28} fontSize={16} textAnchor="middle" fill="var(--color-ink-2)">
          {f === 0 ? "開" : f}
        </text>
      ))}

      {/* 今 → 次 の矢印（両端を丸印の外まで短くする） */}
      {current && next && !same && (() => {
        const x1 = fretX(current.fret), y1 = strY(current.string);
        const x2 = fretX(next.fret), y2 = strY(next.string);
        const len = Math.hypot(x2 - x1, y2 - y1);
        const cut = DOT_R + 4;
        if (len <= cut * 2) return null;
        const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        return (
          <line
            x1={x1 + ux * cut} y1={y1 + uy * cut}
            x2={x2 - ux * (cut + 2)} y2={y2 - uy * (cut + 2)}
            stroke="var(--color-ink-2)" strokeWidth={2}
            markerEnd="url(#mf-arrow)"
          />
        );
      })()}

      {/* 次の音 ○ */}
      {next && (
        <g>
          <circle
            cx={fretX(next.fret)} cy={strY(next.string)} r={same ? DOT_R + 5 : DOT_R}
            fill="var(--color-bg)" stroke="var(--color-next)" strokeWidth={3}
          />
          {!same && (
            <text x={fretX(next.fret)} y={strY(next.string) + 5} fontSize={14} fontWeight={700} textAnchor="middle" fill="var(--color-next)">
              {next.fret}
            </text>
          )}
        </g>
      )}

      {/* 今の音 ● */}
      {current && (
        <g>
          <circle cx={fretX(current.fret)} cy={strY(current.string)} r={DOT_R} fill="var(--color-root)" />
          <text x={fretX(current.fret)} y={strY(current.string) + 5} fontSize={14} fontWeight={700} textAnchor="middle" fill="var(--color-bg)">
            {current.fret}
          </text>
        </g>
      )}
    </svg>
  );
}
