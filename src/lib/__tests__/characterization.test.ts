// リファクタ前の挙動を固定するスナップショットテスト。
// 音楽ロジックを変更したときに、意図しない差分がないかをここで確認する。
import { describe, it, expect } from "vitest";
import { parseChord, isChordLine, extractChords, getChordDetail } from "../chordParser";
import { getLinePlays, transposeToken, calcSoundingKey } from "../bassPlayUtils";
import { getDegreeMap, getDegreeLabel, getDegreeFunction } from "../degreeAnalyzer";
import { getKeyInfo } from "../keyData";
import { generateTab, getRootNote, getQualityKey, phraseData } from "../phraseData";
import { buildSong } from "../scoreParser";

// 指板図の確認に使ってきたコード（17種以上）＋表記ゆれ
const CHORDS = [
  "C", "Cm", "C7", "Cmaj7", "CM7", "Cm7", "Cdim", "Cdim7", "Caug", "Cm7b5", "Csus4", "Csus2",
  "C6", "Cadd9", "C9", "Am", "Am7", "F", "Fmaj7", "G", "G7", "Em", "Em7", "D", "Dm7",
  "Bb", "Bbmaj7", "Eb", "Ab", "Db", "Gb", "F#m", "F#m7b5", "C#m", "G#m", "Bm7-5", "B",
  "C/E", "C/G", "D/F#", "G/B", "Am/G", "Bb/D", "E♭", "F♯m", "Fb", "Cb",
];

describe("chordParser", () => {
  it("parseChord", () => {
    expect(Object.fromEntries(CHORDS.map(c => [c, parseChord(c)]))).toMatchSnapshot();
  });

  it("getChordDetail（構成音・指板ポジション・アドバイス）", () => {
    expect(
      Object.fromEntries(CHORDS.map(c => [c, getChordDetail(parseChord(c))]))
    ).toMatchSnapshot();
  });

  it("ルートは複数弦にあっても最低フレットの1つだけ", () => {
    for (const c of CHORDS) {
      const roots = getChordDetail(parseChord(c)).positions.filter(p => p.intervalName === "ルート");
      expect(roots.length, c).toBeLessThanOrEqual(1);
    }
  });

  it("isChordLine / extractChords", () => {
    const lines = [
      "C G Am F",
      "C/E F G7 C",
      "君の声が聞こえる",
      "Am7  D7  Gmaj7",
      "hello world",
      "N.C. C",
      "",
      "Bm7-5 E7 Am",
      "C♯m7 F♯",
    ];
    expect(lines.map(l => ({ l, isChord: isChordLine(l), chords: extractChords(l) }))).toMatchSnapshot();
  });
});

describe("bassPlayUtils", () => {
  it("getLinePlays", () => {
    expect(getLinePlays(extractChords("C G Am F C C Em Bb"))).toMatchSnapshot();
  });

  it("transposeToken", () => {
    const tokens = ["C", "Am7", "C/E", "Bb", "F#m7b5", "Eb/G"].map(parseChord);
    expect([-3, -1, 0, 2, 5, 11].map(n => tokens.map(t => transposeToken(t, n).name))).toMatchSnapshot();
  });

  it("calcSoundingKey", () => {
    expect([
      calcSoundingKey("G", 2, -1),
      calcSoundingKey("Am", 3, 0),
      calcSoundingKey("Bb", 1, 0),
      calcSoundingKey("Eb", 0, 0),
      calcSoundingKey(undefined, 2, 0),
      calcSoundingKey("C", 0, -2),
    ]).toEqual(["G#", "Cm", "B", "Eb", "?", "A#"]);
  });
});

describe("degreeAnalyzer", () => {
  const KEYS = ["C", "G", "D", "A", "E", "F", "Bb", "Eb", "Ab", "Am", "Em", "Dm", "F#m", "C#m", "Bbm"];

  it("getDegreeMap", () => {
    expect(Object.fromEntries(KEYS.map(k => [k, getDegreeMap(k)]))).toMatchSnapshot();
  });

  it("getDegreeLabel / getDegreeFunction", () => {
    const result: Record<string, Record<string, string>> = {};
    for (const k of KEYS) {
      const map = getDegreeMap(k);
      result[k] = Object.fromEntries(
        CHORDS.map(c => {
          const d = getDegreeLabel(c, map);
          return [c, `${d}:${getDegreeFunction(d)}`];
        })
      );
    }
    expect(result).toMatchSnapshot();
  });
});

describe("keyData", () => {
  it("getKeyInfo", () => {
    expect(["C", "G", "Bb", "Am", "F#m", "Eb", "C#m"].map(getKeyInfo)).toMatchSnapshot();
  });
});

describe("phraseData", () => {
  it("getRootNote / getQualityKey", () => {
    expect(CHORDS.map(c => [c, getRootNote(c), getQualityKey(c)])).toMatchSnapshot();
  });

  it("generateTab（全フレーズ × 代表ルート）", () => {
    const out: string[] = [];
    for (const [q, set] of Object.entries(phraseData)) {
      for (const [cat, phrases] of Object.entries(set)) {
        for (const p of phrases) {
          for (const root of ["C", "E", "A", "F#"]) {
            out.push(`${q}/${cat}/${p.name}/${root}\n${generateTab(p.pattern, root, p.beats)}`);
          }
        }
      }
    }
    expect(out).toMatchSnapshot();
  });
});

describe("scoreParser", () => {
  it("buildSong", () => {
    const raw = ["C G Am F", "あいうえお", "F G", "かきくけこ", "C/E F G C", "", "Am F G C"].join("\n");
    const song = buildSong(raw, {
      title: "テスト曲",
      artist: "テスト",
      key: "C",
      capo: 0,
      sections: [
        { type: "verse", label: "Aメロ", warnings: [], startLine: 0, endLine: 3 },
        { type: "chorus", label: "サビ", warnings: [{ type: "slash", label: "ベース音確認" }], startLine: 4, endLine: 6 },
      ],
    });
    expect(song).toMatchSnapshot();
  });
});
