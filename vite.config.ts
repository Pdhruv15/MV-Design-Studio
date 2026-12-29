import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** The built app runs only its own code and loads nothing from outside. */
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const csp = (): Plugin => ({
  name: 'mvds-csp',
  apply: 'build',
  transformIndexHtml: (html) => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n<meta http-equiv="Content-Security-Policy" content="${CSP}" />`)
});

export default defineConfig({ plugins: [react(), csp()], base: './', build: { outDir: 'dist', chunkSizeWarningLimit: 1500, license: { fileName: 'third-party-licences.md' } } });
