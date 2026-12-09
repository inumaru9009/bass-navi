// U-FRETで使われるコード表記が消えずに読めること、英語の歌詞をコードと誤認しないこと
import { describe, it, expect } from "vitest";
import { extractChords, isChordLine, getChordDetail, parseChord } from "../chordParser";
import { getDegreeLabel, getDegreeMap } from "../degreeAnalyzer";
import { getQualityKey } from "../phraseData";

const U_FRET_SPELLINGS = [
  "C", "Am", "CM7", "Cmaj7", "Bm7-5", "Bm7(b5)", "Bm7(-5)", "Am7(9)", "C7(9)", "E7(b9)", "F#7(#9)",
  "D7sus4", "Gsus4", "Gsus2", "AmM7", "Cadd9", "C6(9)", "G+", "Caug", "Cdim", "Cdim7", "C#m7-5",
  "F#m7(11)", "Bb7(13)", "E♭M7", "Cm6", "C9", "G7(9,13)", "Dm7(9)/G", "C/E", "D/F#", "Fm7-5/B",
  "Ｃ＃m7（9）".replace("Ｃ", "C"), "Bm7♭5",
];

describe("コード表記", () => {
  it.each(U_FRET_SPELLINGS)("%s は消えない", c => {
    expect(extractChords(c)).toHaveLength(1);
    expect(isChordLine(`${c}  ${c}`)).toBe(true);
  });

  it("U-FRETのコード行（2スペース区切り）がそのまま読める", () => {
    const line = "CM7  Bm7-5  E7(b9)  Am7(9)  D7sus4  G";
    expect(isChordLine(line)).toBe(true);
    expect(extractChords(line).map(c => c.name)).toEqual(["CM7", "Bm7-5", "E7(b9)", "Am7(9)", "D7sus4", "G"]);
  });

  it.each([
    "Bad", "Add", "Dad", "Cage", "Ego", "Be", "Face", "Ace", "Dime", "Gain", "Fade", "Bass", "Each",
  ])("英単語 %s はコードではない", w => {
    expect(extractChords(w)).toHaveLength(0);
  });

  it.each([
    "A Day In The Life",
    "Be my baby tonight",
    "君の声が聞こえる",
    "曲名: マリーゴールド",
    "Get back to where you once belonged",
  ])("歌詞行「%s」はコード行ではない", l => {
    expect(isChordLine(l)).toBe(false);
  });

  it("長い入力でも一瞬で終わる（正規表現のバックトラック対策）", () => {
    const t = Date.now();
    isChordLine("C" + "1".repeat(5000) + "x");
    isChordLine("Cm" + "(9".repeat(2000));
    expect(Date.now() - t).toBeLessThan(200);
  });
});

describe("表記ゆれでも構成音・ルート位置が正しい", () => {
  const tones = (c: string) => getChordDetail(parseChord(c)).safeNotes;
  const intervals = (c: string) => getChordDetail(parseChord(c)).positions.map(p => p.intervalName);

  it("マイナー系は短3度", () => {
    expect(tones("Am7(9)")).toEqual(tones("Am7"));
    expect(tones("F#m7(11)")).toEqual(tones("F#m7"));
    expect(tones("AmM7")).toEqual(["A", "C", "E", "G#"]);
  });

  it("ハーフディミニッシュは ♭5", () => {
    expect(tones("Bm7-5")).toEqual(["B", "D", "F", "A"]);
    expect(tones("Bm7(b5)")).toEqual(["B", "D", "F", "A"]);
    // 指板図は表記ゆれがあっても Bm7b5 と同じ
    expect(intervals("Bm7-5")).toEqual(intervals("Bm7b5"));
    expect(intervals("Bm7(b5)")).toEqual(intervals("Bm7b5"));
    expect(intervals("Bm7-5")).not.toContain("5th");
  });

  it("M7 は maj7 と同じ", () => {
    expect(tones("CM7")).toEqual(tones("Cmaj7"));
    expect(intervals("CM7")).toEqual(intervals("Cmaj7"));
  });

  it("7sus4 は3度を含まない", () => {
    expect(tones("D7sus4")).toEqual(["D", "G", "A", "C"]);
    expect(intervals("D7sus4")).not.toContain("3rd");
  });

  it("テンション付きでも7th系の音は保つ", () => {
    expect(tones("E7(b9)").slice(0, 4)).toEqual(tones("E7"));
    expect(tones("C6(9)").slice(0, 4)).toEqual(tones("C6"));
  });

  it("G+ は増和音", () => {
    expect(tones("G+")).toEqual(tones("Gaug"));
  });

  it("分数コードはベース音でポジションを出す", () => {
    const d = getChordDetail(parseChord("Fm7-5/B"));
    expect(d.bass).toBe("B");
    expect(d.positions.find(p => p.intervalName === "ルート")).toBeDefined();
  });
});

describe("度数・フレーズとの連携", () => {
  it("キーCで Bm7-5 は VIIm♭5、CM7 は I、Am7(9) は VIm", () => {
    const map = getDegreeMap("C");
    expect(getDegreeLabel("Bm7-5", map)).toBe("VIIm♭5");
    expect(getDegreeLabel("CM7", map)).toBe("I");
    expect(getDegreeLabel("Am7(9)", map)).toBe("VIm");
    expect(getDegreeLabel("G7(9)", map)).toBe("V");
    expect(getDegreeLabel("G7sus4", map)).toBe("V");
  });

  it("フレーズの種類", () => {
    expect(getQualityKey("Bm7-5")).toBe("dim");
    expect(getQualityKey("Bm7(b5)")).toBe("dim");
    expect(getQualityKey("G+")).toBe("aug");
    expect(getQualityKey("CM7")).toBe("M7");
  });
});
