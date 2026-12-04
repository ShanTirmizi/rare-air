import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    target: 'es2022',
    // Flags are fetched as files when shown, not inlined into the script.
    assetsInlineLimit: (file: string) => (file.includes('flag-icons') ? false : undefined),
    // Rapier ships its WASM inlined, so the game chunk is big by design.
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        roll: resolve(__dirname, 'roll/index.html'),
        quiz: resolve(__dirname, 'quiz/index.html'),
      },
    },
  },
  server: { port: 5190 },
});
