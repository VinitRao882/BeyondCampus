import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

function releaseCache() {
  return {
    name: 'beyondcampus-release-cache',
    apply: 'build',
    writeBundle(options, bundle) {
      const path = resolve(options.dir, 'sw.js');
      const worker = readFileSync(path, 'utf8');
      const hash = createHash('sha256').update(worker);
      for (const name of Object.keys(bundle).sort()) {
        hash.update(name);
        const entry = bundle[name];
        hash.update(entry.type === 'chunk' ? entry.code : entry.source);
      }
      writeFileSync(path, worker.replace('__RELEASE_CACHE_ID__', hash.digest('hex').slice(0, 20)));
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), releaseCache()],
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
});
