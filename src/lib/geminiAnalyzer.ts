// src/lib/geminiAnalyzer.ts
// 譜面の解析はサーバー（api/analyze.ts）経由で行う。APIキーはブラウザに持たない。

import type { GeminiAnalysisResult } from "../types";

export async function analyzeWithGemini(
  rawText: string
): Promise<GeminiAnalysisResult> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rawText }),
  });

  const data = (await response.json().catch(() => null)) as
    | (GeminiAnalysisResult & { error?: string })
    | null;

  if (!response.ok || !data) {
    throw new Error(data?.error ?? `解析APIエラー: ${response.status}`);
  }
  return data;
}
