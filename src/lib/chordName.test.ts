import { describe, it, expect } from "vitest";
import { splitChordName, chordNameLabel } from "./chordName";

describe("splitChordName", () => {
  it("根音・変化記号・種類", () => {
    expect(splitChordName("C")).toEqual({ letter: "C", accidental: "", quality: "", bass: null, valid: true });
    expect(splitChordName("F#m7")).toMatchObject({ letter: "F", accidental: "♯", quality: "m7" });
    expect(splitChordName("Bbmaj7")).toMatchObject({ letter: "B", accidental: "♭", quality: "maj7" });
    expect(splitChordName("E♭")).toMatchObject({ letter: "E", accidental: "♭", quality: "" });
  });

  it("表記の正規化（M7→maj7、-5→♭5、b9→♭9、#11→♯11）", () => {
    expect(splitChordName("CM7").quality).toBe("maj7");
    expect(splitChordName("Bm7-5").quality).toBe("m7♭5");
    expect(splitChordName("Bm7b5").quality).toBe("m7♭5");
    expect(splitChordName("G7b9").quality).toBe("7♭9");
    expect(splitChordName("C7#11").quality).toBe("7♯11");
    expect(splitChordName("Cmaj7").quality).toBe("maj7");
    expect(splitChordName("Cm").quality).toBe("m");
  });

  it("分数コード", () => {
    expect(splitChordName("C/E")).toMatchObject({ letter: "C", quality: "", bass: { letter: "E", accidental: "" } });
    expect(splitChordName("D/F#").bass).toEqual({ letter: "F", accidental: "♯" });
    expect(splitChordName("Am7/G")).toMatchObject({ quality: "m7", bass: { letter: "G", accidental: "" } });
    expect(splitChordName("Eb/Bb")).toMatchObject({ accidental: "♭", bass: { letter: "B", accidental: "♭" } });
  });

  it("コード名でないものはそのまま", () => {
    expect(splitChordName("N.C.")).toMatchObject({ letter: "N.C.", valid: false });
  });
});

describe("chordNameLabel", () => {
  it("読み上げ用", () => {
    expect(chordNameLabel("C/E")).toBe("C on E");
    expect(chordNameLabel("F#m7")).toBe("F sharp m7");
    expect(chordNameLabel("Bb")).toBe("B flat");
  });
});
