import { defineConfig } from "vite";

export default defineConfig({
  define: { global: "globalThis" },
  resolve: { dedupe: ["@stellar/stellar-sdk"] },
  optimizeDeps: { include: ["buffer", "@stellar/stellar-sdk", "@stellar/stellar-sdk/rpc"] },
  build: {
    target: "es2022",
    commonjsOptions: { include: [/node_modules/], transformMixedEsModules: true },
  },
});
