// src/lib/music/theory.ts
// 音名・弦・コードクオリティの基本定義。音楽ロジックはここを唯一の正とする。
// ⚠️ 半音数は C=0 基準（E=4, A=9, D=2, G=7）。E=0基準と混同しないこと。

/** 弦番号（1=G弦, 2=D弦, 3=A弦, 4=E弦） */
export type BassString = 1 | 2 | 3 | 4;

/** シャープ表記の12音（内部の正規表記） */
export const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export const CHROMATIC_SHARP: readonly string[] = NOTES;
export const CHROMATIC_FLAT: readonly string[] = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

/** フラット表記などをシャープ表記に正規化するための対応表 */
export const NOTE_ALIASES: Readonly<Record<string, string>> = {
  Db: "C#", Eb: "D#", Fb: "E", Gb: "F#", Ab: "G#", Bb: "A#", Cb: "B",
};

/** 正規表記 → C=0基準の半音数 */
export const NOTE_SEMITONES: Readonly<Record<string, number>> = Object.fromEntries(
  NOTES.map((n, i) => [n, i])
);

/** C=0基準の各弦の開放音 */
export const OPEN_STRINGS: Readonly<Record<BassString, number>> = {
  4: 4, // E弦
  3: 9, // A弦
  2: 2, // D弦
  1: 7, // G弦
};

export const STRING_NAMES: Readonly<Record<BassString, string>> = {
  1: "G", 2: "D", 3: "A", 4: "E",
};

/** "Bb" → "A#" のように正規表記へ。未知の表記はそのまま返す */
export function normalizeNote(note: string): string {
  return NOTE_ALIASES[note] ?? note;
}

/** 音名 → 0〜11（未知なら -1） */
export function noteIndex(note: string): number {
  return (NOTES as readonly string[]).indexOf(normalizeNote(note));
}

/** 任意の整数 → シャープ表記の音名（負数・12以上も可） */
export function noteAt(idx: number): string {
  return NOTES[((idx % 12) + 12) % 12];
}

/** 指定した弦で、その音（半音数）が出る 0〜11 フレット */
export function fretOnString(str: BassString, semitone: number): number {
  return (((semitone - OPEN_STRINGS[str]) % 12) + 12) % 12;
}

/** クオリティ文字列を正規キーに変換（例: "m7(9)" → "m7"） */
export function resolveQualityKey(quality: string): string {
  if (!quality) return "";
  // ハーフディミニッシュ: m7b5 / m7-5 / m7(b5) / m7(-5) / ø
  if (/m7(?:b5|-5|\((?:b|-)5\))/.test(quality) || quality.includes("ø")) return "m7b5";
  if (quality.includes("dim7")) return "dim7";
  if (quality.includes("dim") || quality.startsWith("°")) return "dim";
  if (quality.includes("aug") || quality.startsWith("+")) return "aug";
  // sus は3度がないので 7 より先に判定（7sus4 → sus4）
  if (quality.includes("sus4") || quality === "sus") return "sus4";
  if (quality.includes("sus2")) return "sus2";
  // マイナーメジャーセブンス（mM7, mmaj7）は3度が短3度なのでマイナー扱い
  if (/^m(?:M|maj)7/.test(quality)) return "m";
  if (quality.includes("maj7") || quality.includes("M7")) return "maj7";
  if (quality.includes("m7"))   return "m7";
  if (quality.includes("m"))    return "m";
  if (quality.includes("7"))    return "7";
  if (quality.includes("6"))    return "6";
  if (quality.includes("add9") || quality.includes("add2")) return "add9";
  return "";
}
