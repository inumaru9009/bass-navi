// src/lib/play/sequence.ts
// プレイモード用に、曲を「弾く順のコード列」に並べ直す。

import type { ChordToken, Song, Warning } from "../../types";
import { transposeToken } from "../bassPlayUtils";
import { chordRef } from "../song/identity";

export type PlayStep = {
  /** chordRef（セクション-行-位置） */
  ref: string;
  chord: ChordToken;
  sectionIdx: number;
  sectionLabel: string;
  sectionWarnings: Warning[];
  /** セクション内でコードがある行の何行目か（0始まり） */
  lineInSection: number;
  /** セクション内のコードがある行の数 */
  linesInSection: number;
  /** 曲全体で何行目のコード行か（0始まり） */
  lineIdx: number;
  /** 行内の何番目のコードか（0始まり） */
  chordInLine: number;
};

export type PlayLine = {
  sectionIdx: number;
  chords: ChordToken[];
  /** この行の最初のステップ番号 */
  firstStep: number;
};

export type PlaySequence = {
  steps: PlayStep[];
  lines: PlayLine[];
};

/** transposeBy: 実音表示のときのカポ分の移調（ScoreView と同じ値） */
export function buildPlaySequence(song: Song, transposeBy = 0): PlaySequence {
  const steps: PlayStep[] = [];
  const lines: PlayLine[] = [];

  song.sections.forEach((section, sectionIdx) => {
    const chordLines = section.lines
      .map((line, lineIdxInSection) => ({ line, lineIdxInSection }))
      .filter(({ line }) => line.chords.length > 0);

    chordLines.forEach(({ line, lineIdxInSection }, lineInSection) => {
      const chords = transposeBy ? line.chords.map(c => transposeToken(c, transposeBy)) : line.chords;
      lines.push({ sectionIdx, chords, firstStep: steps.length });
      chords.forEach((chord, chordInLine) => {
        steps.push({
          ref: chordRef(sectionIdx, lineIdxInSection, chordInLine),
          chord,
          sectionIdx,
          sectionLabel: section.label,
          sectionWarnings: section.warnings,
          lineInSection,
          linesInSection: chordLines.length,
          lineIdx: lines.length - 1,
          chordInLine,
        });
      });
    });
  });

  return { steps, lines };
}

/** そのステップが属するセクションの先頭ステップ */
export function sectionStart(seq: PlaySequence, idx: number): number {
  const s = seq.steps[idx]?.sectionIdx;
  if (s === undefined) return 0;
  let i = idx;
  while (i > 0 && seq.steps[i - 1].sectionIdx === s) i--;
  return i;
}

/** 次のセクションの先頭ステップ（なければ -1） */
export function nextSectionStart(seq: PlaySequence, idx: number): number {
  const s = seq.steps[idx]?.sectionIdx;
  for (let i = idx + 1; i < seq.steps.length; i++) {
    if (seq.steps[i].sectionIdx !== s) return i;
  }
  return -1;
}

/** 前のセクションの先頭ステップ（今がセクション先頭でなければ、今のセクションの先頭） */
export function prevSectionStart(seq: PlaySequence, idx: number): number {
  const start = sectionStart(seq, idx);
  if (start < idx) return start;
  return start > 0 ? sectionStart(seq, start - 1) : 0;
}

/**
 * セクションの切り替わりの予告。
 * 今の行から数えて lookaheadLines 行以内に次のセクションが始まるなら、その情報を返す。
 */
export function upcomingSection(
  seq: PlaySequence,
  idx: number,
  lookaheadLines = 2
): { label: string; warnings: Warning[]; linesAway: number } | null {
  const step = seq.steps[idx];
  if (!step) return null;
  for (let d = 1; d <= lookaheadLines; d++) {
    const line = seq.lines[step.lineIdx + d];
    if (!line) return null;
    if (line.sectionIdx !== step.sectionIdx) {
      const first = seq.steps[line.firstStep];
      return { label: first.sectionLabel, warnings: first.sectionWarnings, linesAway: d };
    }
  }
  return null;
}
