// api/analyze.ts
// Vercel Function: 譜面テキストを受け取り、Gemini で解析した結果を返す。
// APIキー（GEMINI_API_KEY）はサーバー側の環境変数にだけ置き、ブラウザには出さない。

import { buildPrompt, extractAnalysis } from "../src/lib/gemini/prompt";

const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

/** 譜面テキストの上限（U-FRETの1曲は数千〜1万文字程度） */
export const MAX_RAW_TEXT_LENGTH = 50_000;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return json({ error: "サーバーに GEMINI_API_KEY が設定されていません" }, 500);
  }

  let rawText: unknown;
  try {
    ({ rawText } = (await request.json()) as { rawText?: unknown });
  } catch {
    return json({ error: "リクエストの形式が正しくありません" }, 400);
  }
  if (typeof rawText !== "string" || !rawText.trim()) {
    return json({ error: "譜面テキストが空です" }, 400);
  }
  if (rawText.length > MAX_RAW_TEXT_LENGTH) {
    return json({ error: `譜面テキストが長すぎます（上限 ${MAX_RAW_TEXT_LENGTH} 文字）` }, 413);
  }

  const response = await fetch(GEMINI_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildPrompt(rawText) }] }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 16384,
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
  });

  if (!response.ok) {
    return json({ error: `Gemini API error: ${response.status}` }, 502);
  }

  try {
    return json(extractAnalysis(await response.json()));
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 502);
  }
}
