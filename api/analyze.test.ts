import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { POST, MAX_RAW_TEXT_LENGTH } from "./analyze";

function req(body: unknown): Request {
  return new Request("http://localhost/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const ANALYSIS = { title: "曲", key: "C", sections: [] };

function geminiOk(text: string) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ thought: true, text: "考え中" }, { text }] } }] }));
}

describe("POST /api/analyze", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
  });

  it("キーはヘッダーで送り、URLには載せない。思考パートは飛ばしてJSONを返す", async () => {
    fetchMock.mockResolvedValue(geminiOk("```json\n" + JSON.stringify(ANALYSIS) + "\n```"));
    const res = await POST(req({ rawText: "C G\nあいう" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(ANALYSIS);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).not.toContain("test-key");
    expect(init.headers["x-goog-api-key"]).toBe("test-key");
    expect(JSON.parse(init.body).contents[0].parts[0].text).toContain("0:C G");
  });

  it("キー未設定なら500", async () => {
    delete process.env.GEMINI_API_KEY;
    expect((await POST(req({ rawText: "C" }))).status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("不正な入力は400、長すぎる入力は413（Geminiを呼ばない）", async () => {
    expect((await POST(req("{broken"))).status).toBe(400);
    expect((await POST(req({ rawText: "  " }))).status).toBe(400);
    expect((await POST(req({ rawText: 123 }))).status).toBe(400);
    expect((await POST(req({ rawText: "a".repeat(MAX_RAW_TEXT_LENGTH + 1) }))).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Gemini のエラーや壊れた応答は502でメッセージを返す", async () => {
    fetchMock.mockResolvedValueOnce(new Response("", { status: 429 }));
    const r1 = await POST(req({ rawText: "C" }));
    expect(r1.status).toBe(502);
    expect((await r1.json()).error).toContain("429");

    fetchMock.mockResolvedValueOnce(geminiOk("JSONではない"));
    const r2 = await POST(req({ rawText: "C" }));
    expect(r2.status).toBe(502);
    expect((await r2.json()).error).toContain("パース失敗");
  });
});
