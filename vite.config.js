
import { defineConfig } from "vite";
import basicSsl from "@vitejs/plugin-basic-ssl";

export default defineConfig({
  root: ".",

  plugins: [basicSsl()],

  server: {
    host: "0.0.0.0",
    port: 5173,
    open: true,

    allowedHosts: [
      "tiny-evidence-territory-lol.trycloudflare.com"
    ],

    proxy: {
      "/api": {
        target: "http://localhost:5001",
        changeOrigin: true,
        secure: false
      }
    }
  },

  build: {
    outDir: "dist",
    sourcemap: true
  }
});
