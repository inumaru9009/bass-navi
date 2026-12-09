import { describe, it, expect, beforeEach } from "vitest";
import type { Song } from "../../types";
import { makeSongId, chordRef } from "./identity";
import {
  CURRENT_KEY, LEGACY_KEY, LIBRARY_KEY,
  deleteSong, getCurrentSongId, getSong, listSongs, migrateLegacy, saveSong, setCurrentSongId,
} from "./songStore";

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

function song(title: string, artist?: string, rawText = "C G Am F"): Song {
  return { id: makeSongId(title, artist, rawText), title, artist, key: "C", sections: [], rawText };
}

describe("identity", () => {
  it("同じ曲名・アーティストなら表記ゆれがあっても同じID", () => {
    expect(makeSongId("マリーゴールド", "あいみょん", "a")).toBe(makeSongId(" マリーゴールド ", "あいみょん", "b"));
    expect(makeSongId("Lemon", "米津玄師", "")).toBe(makeSongId("ＬＥＭＯＮ", "米津玄師", ""));
  });

  it("曲名が違えば別ID", () => {
    expect(makeSongId("A", "x", "")).not.toBe(makeSongId("B", "x", ""));
  });

  it("曲名が無ければ譜面本文から作る", () => {
    expect(makeSongId("", undefined, "C G")).not.toBe(makeSongId("", undefined, "Am F"));
    expect(makeSongId("", undefined, "C G")).toMatch(/^song-[0-9a-f]{8}$/);
  });

  it("chordRef", () => {
    expect(chordRef(1, 2, 3)).toBe("1-2-3");
  });
});

describe("songStore", () => {
  let s: MemoryStorage;
  beforeEach(() => { s = new MemoryStorage(); });

  it("保存・取得・一覧・削除", () => {
    const a = saveSong(song("A"), s);
    const b = saveSong(song("B"), s);
    expect(getSong(a.id, s)?.title).toBe("A");
    expect(listSongs(s).map(x => x.title).sort()).toEqual(["A", "B"]);
    deleteSong(a.id, s);
    expect(getSong(a.id, s)).toBeNull();
    expect(listSongs(s).map(x => x.id)).toEqual([b.id]);
  });

  it("同じ曲の再取り込みは上書きで、追加日時は保つ", () => {
    const first = saveSong(song("A", "x", "C"), s);
    const addedAt = JSON.parse(s.getItem(LIBRARY_KEY)!).songs[first.id].addedAt;
    saveSong(song("A", "x", "C G"), s);
    const lib = JSON.parse(s.getItem(LIBRARY_KEY)!);
    expect(Object.keys(lib.songs)).toHaveLength(1);
    expect(lib.songs[first.id].addedAt).toBe(addedAt);
    expect(lib.songs[first.id].song.rawText).toBe("C G");
  });

  it("現在の曲を削除したら現在の曲の指定も消える", () => {
    const a = saveSong(song("A"), s);
    setCurrentSongId(a.id, s);
    deleteSong(a.id, s);
    expect(getCurrentSongId(s)).toBeNull();
  });

  it("旧形式（IDなしの1曲）をライブラリへ移行する", () => {
    const legacy = { title: "旧曲", key: "G", sections: [], rawText: "G D" };
    s.setItem(LEGACY_KEY, JSON.stringify(legacy));
    migrateLegacy(s);
    expect(s.getItem(LEGACY_KEY)).toBeNull();
    const id = s.getItem(CURRENT_KEY)!;
    expect(getSong(id, s)?.title).toBe("旧曲");
    migrateLegacy(s); // 2回目は何もしない
    expect(listSongs(s)).toHaveLength(1);
  });

  it("壊れた旧データは捨てる", () => {
    s.setItem(LEGACY_KEY, "{broken");
    migrateLegacy(s);
    expect(s.getItem(LEGACY_KEY)).toBeNull();
    expect(listSongs(s)).toEqual([]);
  });

  it("壊れたライブラリは空として扱う", () => {
    s.setItem(LIBRARY_KEY, "not json");
    expect(listSongs(s)).toEqual([]);
  });
});
