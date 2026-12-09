// src/lib/play/rootPosition.ts
// プレイモードで「どこを押さえるか」を出す。
// 初心者向けカリキュラム（Lv1: E/A弦のルートを即答）に合わせて、E弦とA弦の低いフレットだけを使う。

import type { ChordToken } from "../../types";
import { NOTE_SEMITONES, STRING_NAMES, fretOnString, normalizeNote, type BassString } from "../music/theory";

export type RootPosition = {
  string: BassString;
  fret: number;
  /** 実際に弾く音（分数コードなら分母） */
  note: string;
};

/** 弾く音（分数コードはベース音） */
export function playedNote(chord: ChordToken): string {
  return normalizeNote(chord.bass ?? chord.root);
}

/** E弦・A弦のうち低いフレットの方（同じならE弦） */
export function rootPosition(chord: ChordToken): RootPosition | null {
  const note = playedNote(chord);
  const semitone = NOTE_SEMITONES[note];
  if (semitone === undefined) return null;
  const onE = fretOnString(4, semitone);
  const onA = fretOnString(3, semitone);
  return onA < onE ? { string: 3, fret: onA, note } : { string: 4, fret: onE, note };
}

/** "A弦5f" / "E弦開放" */
export function positionLabel(pos: RootPosition): string {
  return `${STRING_NAMES[pos.string]}弦${pos.fret === 0 ? "開放" : `${pos.fret}f`}`;
}

/** 移動のしかたを短い言葉で（"そのまま" / "+2f" / "弦↑ 同じf" など） */
export function moveHint(from: RootPosition, to: RootPosition): string {
  if (from.string === to.string && from.fret === to.fret) return "そのまま";
  const parts: string[] = [];
  // 弦番号が小さいほど高い弦（4=E が一番低い）
  if (to.string < from.string) parts.push("弦↑");
  if (to.string > from.string) parts.push("弦↓");
  const d = to.fret - from.fret;
  parts.push(d === 0 ? "同じf" : d > 0 ? `+${d}f` : `${d}f`);
  return parts.join(" ");
}
