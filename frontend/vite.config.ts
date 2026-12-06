import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Not prefixed with VITE_ so it is never exposed to the client bundle.
  const env = loadEnv(mode, process.cwd(), "");
  const apiProxyTarget = env.API_PROXY_TARGET || "http://localhost:8000";
  const backendProxy = { target: apiProxyTarget, changeOrigin: true };

  return {
    plugins: [react(), tailwindcss()],
    server: {
      host: "0.0.0.0",
      proxy: {
        "/api": backendProxy,
        "/health": backendProxy,
      },
    },
    build: {
      rolldownOptions: {
        output: {
          // Split vendors so app changes do not invalidate their cache and no chunk exceeds 500 kB.
          codeSplitting: {
            groups: [
              {
                name: "react-vendor",
                test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              },
              {
                name: "charts-vendor",
                test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|es-toolkit|immer|redux|@reduxjs|reselect|decimal\.js-light|react-redux|use-sync-external-store|tiny-invariant|eventemitter3)[\\/]/,
              },
              { name: "vendor", test: /node_modules[\\/]/ },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
