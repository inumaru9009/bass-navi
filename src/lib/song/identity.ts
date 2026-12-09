// src/lib/song/identity.ts
// 曲・コード出現位置の識別子。練習ログや習熟度をここで決めたIDに紐付ける。

function normalizeForId(s: string): string {
  // ⚠️ \s は使わない（CLAUDE.md の確認済み判断）
  return s.normalize("NFKC").toLowerCase().replace(/[ \t\n\r　]+/g, "");
}

/** 32bit FNV-1a ハッシュ（16進8桁） */
function fnv1a(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/**
 * 曲ID。曲名＋アーティストから決まるので、同じ曲を取り込み直しても同じIDになる。
 * 曲名が取れなかった場合は譜面本文から作る。
 */
export function makeSongId(title: string | undefined, artist: string | undefined, rawText: string): string {
  const t = normalizeForId(title ?? "");
  const key = t ? `${t}|${normalizeForId(artist ?? "")}` : `raw|${normalizeForId(rawText)}`;
  return `song-${fnv1a(key)}`;
}

/** 曲中の1つのコード出現を指すID（セクション番号-行番号-行内の位置、すべて0始まり） */
export function chordRef(sectionIdx: number, lineIdx: number, chordIdx: number): string {
  return `${sectionIdx}-${lineIdx}-${chordIdx}`;
}
