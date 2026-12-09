import { describe, it, expect } from "vitest";
import type { Song } from "../../types";
import { parseChord, extractChords } from "../chordParser";
import { buildPlaySequence, nextSectionStart, prevSectionStart, sectionStart, upcomingSection } from "./sequence";
import { moveHint, positionLabel, rootPosition } from "./rootPosition";

function song(): Song {
  const line = (s: string) => ({ lyric: "歌詞", chords: extractChords(s), isChordOnly: false });
  return {
    id: "song-test", title: "t", key: "C", rawText: "",
    sections: [
      { id: "s0", type: "intro", label: "イントロ", warnings: [], lines: [line("C G")] },
      { id: "s1", type: "verse", label: "Aメロ", warnings: [], lines: [line("C G"), { lyric: "歌詞だけ", chords: [], isChordOnly: false }, line("Am F"), line("Dm G")] },
      { id: "s2", type: "chorus", label: "サビ", warnings: [{ type: "slash", label: "ベース音確認" }], lines: [line("F G C/E Am")] },
    ],
  };
}

describe("buildPlaySequence", () => {
  const seq = buildPlaySequence(song());

  it("コードを弾く順に並べ、歌詞だけの行は飛ばす", () => {
    expect(seq.steps.map(s => s.chord.name)).toEqual(["C", "G", "C", "G", "Am", "F", "Dm", "G", "F", "G", "C/E", "Am"]);
    expect(seq.lines).toHaveLength(5);
  });

  it("chordRef は元の行番号を使う（歌詞だけの行も数える）", () => {
    expect(seq.steps[4].ref).toBe("1-2-0");
  });

  it("セクション内の行の位置", () => {
    expect(seq.steps[4]).toMatchObject({ sectionLabel: "Aメロ", lineInSection: 1, linesInSection: 3 });
  });

  it("カポ分の移調", () => {
    const t = buildPlaySequence(song(), 2);
    expect(t.steps[0].chord.name).toBe("D");
    expect(t.steps[10].chord.name).toBe("D/F#");
  });

  it("セクションの移動", () => {
    expect(sectionStart(seq, 5)).toBe(2);
    expect(nextSectionStart(seq, 5)).toBe(8);
    expect(nextSectionStart(seq, 9)).toBe(-1);
    expect(prevSectionStart(seq, 5)).toBe(2); // 途中なら今のセクションの頭
    expect(prevSectionStart(seq, 2)).toBe(0); // 頭なら前のセクションの頭
    expect(prevSectionStart(seq, 0)).toBe(0);
  });

  it("2行前からセクションの切り替わりを予告する", () => {
    expect(upcomingSection(seq, 2)).toBeNull(); // Aメロ1行目: サビは3行先
    expect(upcomingSection(seq, 4)).toMatchObject({ label: "サビ", linesAway: 2 });
    expect(upcomingSection(seq, 6)).toMatchObject({ label: "サビ", linesAway: 1, warnings: [{ label: "ベース音確認" }] });
    expect(upcomingSection(seq, 11)).toBeNull();
  });
});

describe("rootPosition", () => {
  const pos = (c: string) => rootPosition(parseChord(c))!;

  it("E弦とA弦の低いフレット", () => {
    expect(positionLabel(pos("C"))).toBe("A弦3f");
    expect(positionLabel(pos("G"))).toBe("E弦3f");
    expect(positionLabel(pos("Am"))).toBe("A弦開放");
    expect(positionLabel(pos("E7"))).toBe("E弦開放");
    expect(positionLabel(pos("D"))).toBe("A弦5f");
    expect(positionLabel(pos("Bb"))).toBe("A弦1f");
    expect(positionLabel(pos("F#m"))).toBe("E弦2f");
  });

  it("分数コードは分母の音", () => {
    expect(positionLabel(pos("C/E"))).toBe("E弦開放");
    expect(positionLabel(pos("D/F#"))).toBe("E弦2f");
    expect(pos("C/E").note).toBe("E");
  });

  it("移動のヒント", () => {
    expect(moveHint(pos("C"), pos("C"))).toBe("そのまま");
    expect(moveHint(pos("C"), pos("G"))).toBe("弦↓ 同じf");
    expect(moveHint(pos("C"), pos("D"))).toBe("+2f");
    expect(moveHint(pos("G"), pos("Am"))).toBe("弦↑ -3f");
  });
});
