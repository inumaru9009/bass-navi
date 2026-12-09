// src/components/play/PlayMode.tsx
// プレイモード: 今のコード（NOW）と次のコード（NEXT）だけを大きく出し、演奏を止めずに進める。
// 仕様は docs/service-plan.md 4章（機能）と 6章（見た目）。
//
// 操作
// - 画面の下半分のどこをタップしても「次へ」
// - 上半分をダブルタップ: 補助（度数・押さえる位置）を1.5秒だけ表示
// - キー（譜めくりペダル）: → / PageDown / Space / Enter = 次へ、← / PageUp = 戻る、
//   ↑ = セクションの頭（頭にいれば前のセクション）、↓ = 次のセクション、Esc = 終了
// - 終了は × の長押し（演奏中の誤操作を防ぐ）

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Song } from "../../types";
import { getDegreeFunction, getDegreeLabel, type DegreeFunction } from "../../lib/degreeAnalyzer";
import {
  buildPlaySequence,
  nextSectionStart,
  prevSectionStart,
  upcomingSection,
  type PlaySequence,
} from "../../lib/play/sequence";
import { moveHint, positionLabel, rootPosition, type RootPosition } from "../../lib/play/rootPosition";
import ChordName from "../ui/ChordName";
import MiniFretboard from "./MiniFretboard";
import { useWakeLock } from "./useWakeLock";

type Assist = "full" | "chordOnly";

const ASSIST_KEY = "bass-navi:play-assist";
const PEEK_MS = 1500;
const DOUBLE_TAP_MS = 300;
const EXIT_HOLD_MS = 600;

type Props = {
  song: Song;
  /** 実音表示のときのカポ分の移調（ScoreView と同じ値） */
  transposeBy: number;
  degreeMap: Record<string, string>;
  onExit: () => void;
};

const FUNCTION_LABEL: Record<Exclude<DegreeFunction, "">, { mark: string; text: string; className: string }> = {
  tonic: { mark: "■", text: "落ち着く", className: "text-tonic" },
  subdominant: { mark: "▲", text: "広がる", className: "text-subdom" },
  dominant: { mark: "◆", text: "戻りたい", className: "text-dominant" },
  other: { mark: "・", text: "キー外", className: "text-ink-2" },
};

function loadAssist(): Assist {
  try {
    return localStorage.getItem(ASSIST_KEY) === "chordOnly" ? "chordOnly" : "full";
  } catch {
    return "full";
  }
}

/** 次の数行に分数コードがあるか（予告バッジ用） */
function slashAhead(seq: PlaySequence, idx: number, lines = 2): boolean {
  const step = seq.steps[idx];
  if (!step) return false;
  const lastLine = seq.lines[step.lineIdx + lines];
  const end = lastLine ? lastLine.firstStep + lastLine.chords.length : seq.steps.length;
  for (let i = idx + 1; i < end; i++) {
    if (seq.steps[i].chord.bass) return true;
  }
  return false;
}

export default function PlayMode({ song, transposeBy, degreeMap, onExit }: Props) {
  const seq = useMemo(() => buildPlaySequence(song, transposeBy), [song, transposeBy]);
  const [idx, setIdx] = useState(0);
  const [finished, setFinished] = useState(false);
  const [assist, setAssist] = useState<Assist>(loadAssist);
  const [peeking, setPeeking] = useState(false);
  const [peekCount, setPeekCount] = useState(0);
  const [exitHint, setExitHint] = useState(false);

  useWakeLock(!finished);

  const last = seq.steps.length - 1;

  const goNext = useCallback(() => {
    if (finished) return;
    if (idx >= last) setFinished(true);
    else setIdx(i => i + 1);
  }, [finished, idx, last]);

  const goPrev = useCallback(() => {
    if (finished) {
      setFinished(false);
      return;
    }
    setIdx(i => Math.max(0, i - 1));
  }, [finished]);

  const goSectionHead = useCallback(() => {
    setFinished(false);
    setIdx(i => prevSectionStart(seq, i));
  }, [seq]);

  const goNextSection = useCallback(() => {
    setIdx(i => {
      const n = nextSectionStart(seq, i);
      return n < 0 ? i : n;
    });
  }, [seq]);

  function changeAssist(next: Assist) {
    setAssist(next);
    try {
      localStorage.setItem(ASSIST_KEY, next);
    } catch {
      // 保存できなくても動作は続ける
    }
  }

  // ── 補助をちょっとだけ表示（ダブルタップ） ──
  const peekTimer = useRef<number | undefined>(undefined);
  const lastTap = useRef(0);
  function onUpperPointerDown() {
    const now = Date.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      lastTap.current = 0;
      if (assist === "chordOnly") {
        setPeeking(true);
        setPeekCount(c => c + 1);
        window.clearTimeout(peekTimer.current);
        peekTimer.current = window.setTimeout(() => setPeeking(false), PEEK_MS);
      }
    } else {
      lastTap.current = now;
    }
  }
  useEffect(() => () => window.clearTimeout(peekTimer.current), []);

  // ── 終了ボタンの長押し ──
  const exitTimer = useRef<number | undefined>(undefined);
  function startExitHold() {
    window.clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(onExit, EXIT_HOLD_MS);
  }
  function cancelExitHold() {
    if (exitTimer.current !== undefined) {
      window.clearTimeout(exitTimer.current);
      exitTimer.current = undefined;
      setExitHint(true);
      window.setTimeout(() => setExitHint(false), 1500);
    }
  }
  useEffect(() => () => window.clearTimeout(exitTimer.current), []);

  // ── キー操作（譜めくりペダルは矢印キー／PageUp・PageDown を送るものが多い） ──
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.repeat) return;
      switch (e.key) {
        case "ArrowRight":
        case "PageDown":
        case " ":
        case "Enter":
          e.preventDefault();
          goNext();
          break;
        case "ArrowLeft":
        case "PageUp":
          e.preventDefault();
          goPrev();
          break;
        case "ArrowUp":
          e.preventDefault();
          goSectionHead();
          break;
        case "ArrowDown":
          e.preventDefault();
          goNextSection();
          break;
        case "Escape":
          onExit();
          break;
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goNext, goPrev, goSectionHead, goNextSection, onExit]);

  if (seq.steps.length === 0) {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center h-full gap-6 p-6 text-center">
          <p className="text-ink text-xl">この曲にはコードが見つかりませんでした</p>
          <button onClick={onExit} className="min-h-tap px-6 rounded-card bg-surface text-ink">曲に戻る</button>
        </div>
      </Shell>
    );
  }

  if (finished) {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center h-full gap-6 p-6 text-center">
          <p className="text-root text-5xl font-bold">最後まで弾けた！</p>
          <p className="text-ink-2 text-lg">{song.title}</p>
          {peekCount > 0 && <p className="text-ink-2">補助を見た回数: {peekCount}回</p>}
          <div className="flex flex-col gap-3 w-full max-w-xs mt-4">
            <button
              onClick={() => { setIdx(0); setFinished(false); setPeekCount(0); }}
              className="min-h-tap-play rounded-card bg-root text-bg text-xl font-bold"
            >
              もう一度
            </button>
            <button onClick={onExit} className="min-h-tap-play rounded-card bg-surface text-ink text-xl">
              曲に戻る
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  const step = seq.steps[idx];
  const next = seq.steps[idx + 1];
  const nowPos = rootPosition(step.chord);
  const nextPos = next ? rootPosition(next.chord) : null;
  const showAssist = assist === "full" || peeking;

  const degree = getDegreeLabel(step.chord.name, degreeMap);
  const func = getDegreeFunction(degree);
  const funcInfo = func ? FUNCTION_LABEL[func] : null;

  const upcoming = upcomingSection(seq, idx);
  const slashSoon = slashAhead(seq, idx);
  const followingLine = seq.lines[step.lineIdx + 1];

  return (
    <Shell>
      <div className="grid h-full grid-cols-[minmax(0,1fr)] grid-rows-[6fr_35fr_27fr_14fr_18fr]">
        {/* ── ヘッダー ── */}
        <header className="flex items-center gap-2 px-3 min-h-0">
          <span className="text-ink font-bold text-lg truncate min-w-0">{step.sectionLabel}</span>
          <LineProgress current={step.lineInSection} total={step.linesInSection} />
          <div className="ml-auto flex items-center gap-2 shrink-0">
            <div className="flex rounded-full bg-surface p-1" role="group" aria-label="補助の表示">
              {(["full", "chordOnly"] as const).map(a => (
                <button
                  key={a}
                  onClick={() => changeAssist(a)}
                  aria-pressed={assist === a}
                  className={`h-9 px-2.5 rounded-full text-sm whitespace-nowrap ${assist === a ? "bg-ink text-bg font-bold" : "text-ink-2"}`}
                >
                  {a === "full" ? "補助あり" : "コードだけ"}
                </button>
              ))}
            </div>
            <div className="relative">
              <button
                onPointerDown={startExitHold}
                onPointerUp={cancelExitHold}
                onPointerLeave={() => { window.clearTimeout(exitTimer.current); exitTimer.current = undefined; }}
                onContextMenu={e => e.preventDefault()}
                aria-label="長押しで終了"
                className="w-11 h-11 rounded-full bg-surface text-ink-2 text-xl select-none"
              >
                ×
              </button>
              {exitHint && (
                <span className="absolute right-0 top-12 whitespace-nowrap text-sm bg-surface text-ink px-3 py-1 rounded-card">
                  長押しで終了
                </span>
              )}
            </div>
          </div>
        </header>

        {/* ── NOW（上半分: ダブルタップで補助） ── */}
        <section
          onPointerDown={onUpperPointerDown}
          className="relative flex flex-col items-center justify-center min-h-0 px-4 select-none"
          aria-live="polite"
        >
          <span className="absolute top-1 left-4 text-ink-3 text-sm tracking-widest">NOW</span>
          {peeking && <PeekRing />}
          <div key={idx} className="play-enter flex flex-col items-center">
            <ChordName
              name={step.chord.name}
              className={`font-chord font-bold text-ink ${showAssist ? "text-now" : "text-now-xl"}`}
              bassClassName="text-alert"
            />
            {step.chord.bass && showAssist && (
              <p className="text-alert text-play font-bold mt-1">⚑ 弾くのは {step.chord.bass}</p>
            )}
            {showAssist && (
              <p className="flex flex-wrap justify-center items-baseline gap-x-4 mt-2 text-play">
                {funcInfo && (
                  <span className={funcInfo.className}>
                    {funcInfo.mark} {degree || ""} {funcInfo.text}
                  </span>
                )}
                {nowPos && <span className="text-root font-bold">{positionLabel(nowPos)} ●</span>}
              </p>
            )}
          </div>
        </section>

        {/* ── 下半分: どこをタップしても「次へ」 ── */}
        <div
          onClick={goNext}
          className="row-span-3 grid grid-cols-[minmax(0,1fr)] grid-rows-[27fr_14fr_18fr] min-h-0 cursor-pointer active:bg-white/[0.06] transition-colors duration-75"
        >
          {/* NEXT */}
          <section className="flex flex-col min-h-0 px-4 border-t border-surface">
            <div className="flex items-baseline gap-4 pt-2">
              <span className="text-ink-3 text-sm tracking-widest">NEXT</span>
              {next ? (
                <ChordName name={next.chord.name} className="font-chord font-bold text-next-chord text-ink" bassClassName="text-alert" />
              ) : (
                <span className="text-play text-ink-2">ラスト！</span>
              )}
            </div>
            {next && showAssist && nowPos && nextPos && <MoveText from={nowPos} to={nextPos} />}
            {showAssist && (
              <div className="flex-1 min-h-0 py-1">
                <MiniFretboard current={nowPos} next={nextPos} />
              </div>
            )}
          </section>

          {/* 次の行・セクションの予告 */}
          <section className="flex flex-col justify-center gap-1 px-4 min-h-0 overflow-hidden">
            {upcoming && (
              <p
                key={`${upcoming.label}-${upcoming.linesAway}`}
                className="play-pulse text-alert text-play font-bold border-t-2 border-alert pt-1"
              >
                ⚑ {upcoming.label}へ
                <span className="text-ink-2 font-normal text-lg ml-2">
                  {upcoming.linesAway === 1 ? "次の行から" : "2行後"}
                </span>
                {upcoming.warnings.map(w => (
                  <span key={w.label} className="ml-2 text-lg">［{w.label}］</span>
                ))}
              </p>
            )}
            {followingLine && (
              <p className="flex flex-wrap gap-x-5 text-ink-2 text-play leading-tight">
                {!upcoming && slashSoon && <span className="text-alert text-lg self-center">⚑ 分数</span>}
                {followingLine.chords.map((c, i) => (
                  <ChordName key={i} name={c.name} variant="compact" className="font-chord" />
                ))}
              </p>
            )}
          </section>

          {/* 操作 */}
          <nav className="flex items-stretch gap-2 px-3 pb-3 pt-1 min-h-0">
            <button
              onClick={e => { e.stopPropagation(); goPrev(); }}
              disabled={idx === 0}
              className="min-w-tap-play rounded-card bg-surface text-ink text-lg px-4 disabled:opacity-30"
            >
              ◀ 戻る
            </button>
            <button
              onClick={e => { e.stopPropagation(); goSectionHead(); }}
              className="rounded-card bg-surface text-ink-2 text-base px-3"
            >
              ⇤ 頭へ
            </button>
            <span className="flex-1 flex items-center justify-center rounded-card bg-surface text-ink text-2xl font-bold">
              次へ ▶
            </span>
          </nav>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 bg-bg text-ink h-dvh overflow-hidden touch-manipulation">
      {children}
    </div>
  );
}

function LineProgress({ current, total }: { current: number; total: number }) {
  return (
    <span className="flex gap-0.5 shrink-0" role="img" aria-label={`${total}行中${current + 1}行目`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`w-2 h-3 rounded-sm ${i <= current ? "bg-ink-2" : "bg-surface"}`} />
      ))}
    </span>
  );
}

function MoveText({ from, to }: { from: RootPosition; to: RootPosition }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 text-play leading-tight">
      <span className="whitespace-nowrap">
        <span className="text-root">{positionLabel(from)}</span>
        <span className="text-ink-2"> → </span>
        <span className="text-next font-bold">{positionLabel(to)}</span>
      </span>
      <span className="text-ink-2 text-lg whitespace-nowrap">{moveHint(from, to)}</span>
    </p>
  );
}

/** 補助の残り時間を示すリング */
function PeekRing() {
  return (
    <svg className="absolute top-2 right-4 w-8 h-8 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-surface)" strokeWidth="3" />
      <circle
        cx="18" cy="18" r="15" fill="none" stroke="var(--color-ink-2)" strokeWidth="3"
        strokeDasharray="94.2" className="play-peek-ring"
      />
    </svg>
  );
}
