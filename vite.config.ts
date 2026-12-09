import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import type { IncomingMessage } from "node:http";

/**
 * 開発サーバーで /api/analyze を動かす（本番は Vercel Functions が担当）。
 * キーは .env.local の GEMINI_API_KEY（旧名 VITE_GEMINI_API_KEY も読む）。
 */
function devApi(mode: string): Plugin {
  return {
    name: "bass-navi-dev-api",
    apply: "serve",
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), "");
      process.env.GEMINI_API_KEY ??= env.GEMINI_API_KEY || env.VITE_GEMINI_API_KEY;

      server.middlewares.use("/api/analyze", async (req, res) => {
        try {
          const mod = (await server.ssrLoadModule("/api/analyze.ts")) as typeof import("./api/analyze");
          if (req.method !== "POST") {
            res.statusCode = 405;
            res.end();
            return;
          }
          const body = await readBody(req);
          const response = await mod.POST(
            new Request("http://localhost/api/analyze", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body,
            })
          );
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(await response.text());
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }));
        }
      });
    },
  };
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.setEncoding("utf8");
    req.on("data", chunk => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), devApi(mode)],
  test: {
    include: ["src/**/*.test.{ts,tsx}", "api/**/*.test.ts"],
  },
}));
