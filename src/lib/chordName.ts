// src/lib/chordName.ts
// コード名を表示用の部品に分解する（組版ルールは docs/service-plan.md 6章）。
// 例: "F#m7-5/C#" → 根音 F, ♯, 種類 "m7♭5", ベース C♯

export type ChordNameParts = {
  /** 根音の英字（A〜G）。コード名として読めない場合は元の文字列 */
  letter: string;
  /** 根音の変化記号（"♯" / "♭" / ""） */
  accidental: string;
  /** 和音の種類（"m7", "maj7", "sus4" など。記号は ♯♭ に置換済み） */
  quality: string;
  /** 分数コードのベース音（なければ null） */
  bass: { letter: string; accidental: string } | null;
  /** コード名として解釈できたか */
  valid: boolean;
};

const ACCIDENTAL: Record<string, string> = { "#": "♯", "♯": "♯", b: "♭", "♭": "♭" };

function formatQuality(q: string): string {
  return q
    .replace(/^M7/, "maj7")         // CM7 → Cmaj7（m と M の見間違い防止）
    .replace(/^M9/, "maj9")
    .replace(/-5/g, "♭5")           // Bm7-5 → Bm7♭5
    .replace(/\+5/g, "♯5")
    .replace(/b(?=\d)/g, "♭")       // b5, b9, b13 → ♭5 …
    .replace(/#(?=\d)/g, "♯");      // #5, #9, #11 → ♯5 …
}

export function splitChordName(name: string): ChordNameParts {
  const m = name.trim().match(/^([A-G])([#♯b♭]?)(.*?)(?:\/([A-G])([#♯b♭]?))?$/);
  if (!m) {
    return { letter: name, accidental: "", quality: "", bass: null, valid: false };
  }
  const [, letter, acc, quality, bassLetter, bassAcc] = m;
  return {
    letter,
    accidental: ACCIDENTAL[acc] ?? "",
    quality: formatQuality(quality ?? ""),
    bass: bassLetter ? { letter: bassLetter, accidental: ACCIDENTAL[bassAcc] ?? "" } : null,
    valid: true,
  };
}

/** 読み上げ・aria-label 用のテキスト（"C/E" → "C on E"） */
export function chordNameLabel(name: string): string {
  const p = splitChordName(name);
  if (!p.valid) return name;
  const acc = (a: string) => (a === "♯" ? " sharp" : a === "♭" ? " flat" : "");
  const base = `${p.letter}${acc(p.accidental)}${p.quality ? ` ${p.quality}` : ""}`;
  return p.bass ? `${base} on ${p.bass.letter}${acc(p.bass.accidental)}` : base;
}
