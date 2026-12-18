import { defineConfig, loadEnv, type Plugin } from "vite";

/**
 * In `npm run dev`, serve the Vercel functions in api/ from the dev server,
 * so the fee sponsor and the test-USDC drip work locally with the same code.
 * Secrets come from web/.env.local (gitignored).
 */
function apiInDev(env: Record<string, string>): Plugin {
  return {
    name: "gun-api-in-dev",
    configureServer(server) {
      Object.assign(process.env, env);
      server.middlewares.use(async (req, res, next) => {
        const m = req.url?.match(/^\/api\/(relay|drip)\b/);
        if (!m) return next();
        try {
          const mod = await server.ssrLoadModule(`/api/${m[1]}.ts`);
          const chunks: Buffer[] = [];
          for await (const c of req) chunks.push(c as Buffer);
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
          const request = new Request(`http://localhost${req.url}`, {
            method: req.method,
            headers,
            body: req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks),
          });
          const fn = mod[req.method ?? "GET"] ?? mod.POST;
          const response: Response = await fn(request);
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ success: false, error: String((e as Error).message ?? e) }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [apiInDev(loadEnv(mode, process.cwd(), ""))],
  define: { global: "globalThis" },
  resolve: { dedupe: ["@stellar/stellar-sdk"] },
  optimizeDeps: { include: ["buffer", "@stellar/stellar-sdk", "@stellar/stellar-sdk/rpc"] },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1200,
    commonjsOptions: { include: [/node_modules/], transformMixedEsModules: true },
  },
}));
