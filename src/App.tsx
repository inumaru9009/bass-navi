import { useState, useEffect } from "react";
import type { Song } from "./types";
import { analyzeWithGemini } from "./lib/geminiAnalyzer";
import { buildSong } from "./lib/scoreParser";
import {
  deleteSong,
  getCurrentSongId,
  getSong,
  listSongs,
  migrateLegacy,
  saveSong,
  setCurrentSongId,
  type SongSummary,
} from "./lib/song/songStore";
import ScoreView from "./components/ScoreView";
import BookmarkletGuide from "./components/BookmarkletGuide";

type AppState = "input" | "loading" | "result" | "error" | "guide";

function hasScoreParam(): boolean {
  return new URLSearchParams(window.location.search).has("score");
}

function loadCurrentSong(): Song | null {
  try {
    migrateLegacy();
    const id = getCurrentSongId();
    return id ? getSong(id) : null;
  } catch {
    return null;
  }
}

function safeListSongs(): SongSummary[] {
  try {
    return listSongs();
  } catch {
    return [];
  }
}

export default function App() {
  const [song, setSong] = useState<Song | null>(loadCurrentSong);
  // ブックマークレットから譜面が渡されたときは、保存済みの曲より取り込みを優先する
  const [state, setState] = useState<AppState>(() =>
    song && !hasScoreParam() ? "result" : "input"
  );
  const [library, setLibrary] = useState<SongSummary[]>(safeListSongs);

  const [rawText, setRawText] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [urlCapo, setUrlCapo] = useState<number | null>(null);

  // URLパラメータから譜面テキスト・カポ値を受け取る
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const score = params.get("score");
    const capo = params.get("capo");
    if (score) {
      setRawText(decodeURIComponent(score));
    }
    if (capo !== null) {
      setUrlCapo(parseInt(capo, 10) || 0);
    }
    if (score || capo) {
      window.history.replaceState({}, "", "/");
    }
  }, []);

  function openSong(next: Song) {
    setCurrentSongId(next.id);
    setSong(next);
    setState("result");
  }

  function handleOpen(id: string) {
    const found = getSong(id);
    if (found) openSong(found);
    else setLibrary(safeListSongs());
  }

  function handleDelete(item: SongSummary) {
    if (!window.confirm(`「${item.title}」を削除しますか？`)) return;
    deleteSong(item.id);
    setLibrary(safeListSongs());
  }

  function handleBack() {
    // 曲はライブラリに残し、表示中の曲だけ閉じる
    setCurrentSongId(null);
    setSong(null);
    setLibrary(safeListSongs());
    setState("input");
  }

  async function handleAnalyze() {
    if (!rawText.trim()) return;
    setState("loading");
    try {
      const result = await analyzeWithGemini(rawText);
      const built = buildSong(rawText, result);
      if (urlCapo !== null) {
        built.capo = urlCapo;
      }
      let saved = built;
      try {
        saved = saveSong(built);
      } catch {
        console.warn("曲の保存に失敗しました（容量不足の可能性）");
      }
      setLibrary(safeListSongs());
      openSong(saved);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "エラーが発生しました");
      setState("error");
    }
  }

  if (state === "result" && song) {
    return <ScoreView song={song} onBack={handleBack} />;
  }

  if (state === "guide") {
    return <BookmarkletGuide onBack={() => setState("input")} />;
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4">
      <h1 className="text-2xl font-bold mb-2">Bass Navi</h1>
      <p className="text-gray-400 text-sm mb-6">
        歌詞コード譜を貼り付けて解析
      </p>
      {state === "error" && (
        <div className="w-full max-w-lg bg-red-900 text-red-200 rounded p-3 mb-4 text-sm">
          {errorMsg}
        </div>
      )}
      <textarea
        className="w-full max-w-lg h-64 bg-gray-900 text-white rounded p-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-yellow-500"
        placeholder="U-FRETなどから歌詞コード譜をコピーしてここに貼り付けてください"
        value={rawText}
        onChange={e => setRawText(e.target.value)}
      />
      <button
        onClick={handleAnalyze}
        disabled={state === "loading" || !rawText.trim()}
        className="mt-4 w-full max-w-lg bg-yellow-500 text-black font-bold py-3 rounded disabled:opacity-50"
      >
        {state === "loading" ? "解析中..." : "解析する"}
      </button>
      {state === "loading" && (
        <p className="mt-4 text-gray-400 text-sm animate-pulse">
          Geminiが譜面を解析しています...
        </p>
      )}

      {library.length > 0 && (
        <section className="mt-8 w-full max-w-lg">
          <h2 className="text-sm font-bold text-gray-300 mb-2">取り込んだ曲</h2>
          <ul className="flex flex-col gap-2">
            {library.map(item => (
              <li key={item.id} className="flex items-stretch rounded bg-gray-900 border border-gray-800">
                <button
                  onClick={() => handleOpen(item.id)}
                  className="flex-1 text-left px-3 py-3 min-h-12"
                >
                  <span className="block font-bold truncate">{item.title}</span>
                  <span className="block text-xs text-gray-400 truncate">
                    {[item.artist, item.key && `Key: ${item.key}`].filter(Boolean).join(" ・ ")}
                  </span>
                </button>
                <button
                  onClick={() => handleDelete(item)}
                  aria-label={`${item.title}を削除`}
                  className="px-4 text-gray-500 hover:text-red-400 min-w-12"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button
        onClick={() => setState("guide")}
        className="mt-6 text-gray-500 text-xs underline"
      >
        📖 スマホでの使い方（ブックマークレット）
      </button>
    </div>
  );
}
