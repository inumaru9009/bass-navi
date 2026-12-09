import { describe, it, expect } from "vitest";
import {
  NOTE_SEMITONES, OPEN_STRINGS, fretOnString, normalizeNote, noteAt, noteIndex, resolveQualityKey,
} from "./theory";

describe("theory", () => {
  it("開放弦は C=0 基準（E=4, A=9, D=2, G=7）", () => {
    expect(OPEN_STRINGS).toEqual({ 4: 4, 3: 9, 2: 2, 1: 7 });
    expect(NOTE_SEMITONES.E).toBe(4);
  });

  it("normalizeNote / noteIndex", () => {
    expect(normalizeNote("Bb")).toBe("A#");
    expect(normalizeNote("Cb")).toBe("B");
    expect(normalizeNote("F#")).toBe("F#");
    expect(noteIndex("Eb")).toBe(3);
    expect(noteIndex("H")).toBe(-1);
  });

  it("noteAt は負数・12以上も折り返す", () => {
    expect(noteAt(-1)).toBe("B");
    expect(noteAt(14)).toBe("D");
  });

  it("fretOnString: 弦ごとのフレット", () => {
    expect(fretOnString(4, NOTE_SEMITONES.G)).toBe(3);  // E弦3f = G
    expect(fretOnString(3, NOTE_SEMITONES.C)).toBe(3);  // A弦3f = C
    expect(fretOnString(4, NOTE_SEMITONES.E)).toBe(0);
    expect(fretOnString(1, NOTE_SEMITONES.F)).toBe(10); // G弦10f = F
  });

  it("resolveQualityKey", () => {
    expect(["", "m", "m7", "M7", "maj7", "7", "m7b5", "dim7", "dim", "aug", "sus4", "sus2", "6", "add9", "m7(9)"].map(resolveQualityKey))
      .toEqual(["", "m", "m7", "maj7", "maj7", "7", "m7b5", "dim7", "dim", "aug", "sus4", "sus2", "6", "add9", "m7"]);
  });
});
