import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: ['extension', 'mobile'].includes(mode) ? './' : '/',
  build: { outDir: mode === 'extension' ? 'dist-extension' : mode === 'mobile' ? 'dist-mobile' : 'dist' },
  define: ['extension', 'mobile'].includes(mode) ? { 'import.meta.env.VITE_LOCAL_MODE': JSON.stringify('true') } : {},
  server: {
    host: "::",
    port: 8080,
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
