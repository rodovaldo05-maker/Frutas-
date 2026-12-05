import { defineConfig } from 'vite';

// build só do jogo de luta (corpo.html) para o APK de teste (npm run apk:corpo);
// o script renomeia a página para index.html, que é a que o Capacitor abre
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
    assetsInlineLimit: 0,
    rollupOptions: { input: { corpo: 'corpo.html' } },
  },
});
