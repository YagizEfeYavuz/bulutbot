import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Yalnızca üretim derlemesine Content-Security-Policy ekler (dev sunucusunun satır içi HMR betikleri bozulmasın).
const productionCsp = (): Plugin => ({
  name: 'bulutbot-production-csp',
  apply: 'build',
  transformIndexHtml(html) {
    const policy = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https: http: ws: wss:",
      "frame-src https: http:",
      "object-src 'none'",
      "base-uri 'none'"
    ].join('; ')
    return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`)
  }
})

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), productionCsp()],
  server: {
    port: 5173,
    strictPort: true,
  }
})
