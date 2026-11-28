import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Same build rules as the public site: minified JS/CSS/HTML, one chunk per lazy page.
const minifyHtml = (): Plugin => ({
  name: 'omniplay:minify-html',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml: (html) => html.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').replace(/\s{2,}/g, ' ').trim(),
});

export default defineConfig({
  plugins: [react(), tailwindcss(), minifyHtml()],
  build: { target: 'es2022', modulePreload: { polyfill: false }, sourcemap: false },
  // 127.0.0.1, not "localhost": on Windows Vite would bind IPv6 [::1] only. ADMIN_ORIGIN must match this host
  // exactly, and the SameSite=Strict refresh cookie needs the same host as VITE_API_URL (127.0.0.1:3000).
  server: { host: '127.0.0.1', port: 5174 },
});
