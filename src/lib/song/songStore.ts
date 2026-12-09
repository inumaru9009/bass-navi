// src/lib/song/songStore.ts
// 取り込んだ曲のライブラリ（localStorage）。歌詞を含むため端末内にだけ保存し、外部に送らない。

import type { Song } from "../../types";
import { makeSongId } from "./identity";

export const LIBRARY_KEY = "bass-navi:songs";
export const CURRENT_KEY = "bass-navi:current-song";
/** 1曲だけ保存していた旧形式のキー */
export const LEGACY_KEY = "bass-navi-song";

export const SCHEMA_VERSION = 1;

export type StoredSong = {
  song: Song;
  addedAt: string;
  updatedAt: string;
};

type Library = {
  schemaVersion: number;
  songs: Record<string, StoredSong>;
};

export type SongSummary = {
  id: string;
  title: string;
  artist?: string;
  key?: string;
  updatedAt: string;
};

type KV = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): KV {
  return globalThis.localStorage;
}

function readLibrary(storage: KV): Library {
  try {
    const raw = storage.getItem(LIBRARY_KEY);
    if (!raw) return { schemaVersion: SCHEMA_VERSION, songs: {} };
    const parsed = JSON.parse(raw) as Library;
    if (!parsed || typeof parsed !== "object" || !parsed.songs) {
      return { schemaVersion: SCHEMA_VERSION, songs: {} };
    }
    return parsed;
  } catch {
    return { schemaVersion: SCHEMA_VERSION, songs: {} };
  }
}

function writeLibrary(storage: KV, lib: Library): void {
  storage.setItem(LIBRARY_KEY, JSON.stringify({ ...lib, schemaVersion: SCHEMA_VERSION }));
}

/** IDがない曲（旧データ）にIDを付ける */
export function ensureSongId(song: Song): Song {
  if (song.id) return song;
  return { ...song, id: makeSongId(song.title, song.artist, song.rawText ?? "") };
}

/** 旧形式（1曲だけ）のデータをライブラリへ移す。何度呼んでもよい */
export function migrateLegacy(storage: KV = defaultStorage()): void {
  const raw = storage.getItem(LEGACY_KEY);
  if (!raw) return;
  try {
    const legacy = JSON.parse(raw) as Song | null;
    if (legacy && Array.isArray(legacy.sections)) {
      const song = saveSong(legacy, storage);
      storage.setItem(CURRENT_KEY, song.id);
    }
  } catch {
    // 壊れたデータは捨てる
  }
  storage.removeItem(LEGACY_KEY);
}

/** 曲を保存（同じIDなら上書き）。保存した曲を返す */
export function saveSong(input: Song, storage: KV = defaultStorage()): Song {
  const song = ensureSongId(input);
  const lib = readLibrary(storage);
  const now = new Date().toISOString();
  const prev = lib.songs[song.id];
  lib.songs[song.id] = { song, addedAt: prev?.addedAt ?? now, updatedAt: now };
  writeLibrary(storage, lib);
  return song;
}

export function getSong(id: string, storage: KV = defaultStorage()): Song | null {
  return readLibrary(storage).songs[id]?.song ?? null;
}

export function deleteSong(id: string, storage: KV = defaultStorage()): void {
  const lib = readLibrary(storage);
  delete lib.songs[id];
  writeLibrary(storage, lib);
  if (storage.getItem(CURRENT_KEY) === id) storage.removeItem(CURRENT_KEY);
}

/** 新しく更新した順 */
export function listSongs(storage: KV = defaultStorage()): SongSummary[] {
  return Object.values(readLibrary(storage).songs)
    .map(({ song, updatedAt }) => ({
      id: song.id,
      title: song.title,
      artist: song.artist,
      key: song.key,
      updatedAt,
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getCurrentSongId(storage: KV = defaultStorage()): string | null {
  return storage.getItem(CURRENT_KEY);
}

export function setCurrentSongId(id: string | null, storage: KV = defaultStorage()): void {
  if (id) storage.setItem(CURRENT_KEY, id);
  else storage.removeItem(CURRENT_KEY);
}
