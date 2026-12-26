import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { license: { fileName: 'licenses.txt' } },
  server: {
    host: 'localhost', port: 5173,
    watch: { ignored: ['**/dist-yandex/**', '**/release/**'] },
  },
  optimizeDeps: { entries: ['index.html'] },
  preview: { host: 'localhost', port: 4173 },
});
