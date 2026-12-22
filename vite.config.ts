import { defineConfig } from 'vite';
// Rutas relativas: el juego funciona igual en la raíz de un dominio o dentro de /dimension-x/ en GitHub Pages.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1700,
    rollupOptions: {
      output: { manualChunks: (id) => (id.includes('node_modules/phaser') ? 'phaser' : undefined) },
    },
  },
});
