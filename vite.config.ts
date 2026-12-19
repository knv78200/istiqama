import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Garantit que rien (ni le token GitHub) ne part ailleurs que vers l'application et api.github.com.
const csp: Plugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content:
          "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://api.github.com; object-src 'none'; base-uri 'self'",
      },
      injectTo: 'head-prepend',
    },
  ],
}

// GitHub Pages sert sous /istiqama/ ; définir VITE_BASE_PATH=/ pour Cloudflare Pages ou Vercel.
const base = process.env.VITE_BASE_PATH ?? '/istiqama/'

export default defineConfig({
  base,
  plugins: [
    csp,
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Istiqama',
        short_name: 'Istiqama',
        lang: 'fr',
        display: 'standalone',
        start_url: base,
        scope: base,
        theme_color: '#0B1412',
        background_color: '#0B1412',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      // Seuls les sous-ensembles latins des polices sont utiles en français.
      // Les recueils sont embarqués dans le JS : relever la limite pour qu'ils restent disponibles hors-ligne.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}', '**/*latin*.woff2'], maximumFileSizeToCacheInBytes: 20 * 1024 * 1024 },
    }),
  ],
})
