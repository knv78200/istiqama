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

export default defineConfig({
  base: './', // GitHub Pages sert l'application dans un sous-dossier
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
        start_url: '.',
        theme_color: '#0B1412',
        background_color: '#0B1412',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      // Seuls les sous-ensembles latins des polices sont utiles en français.
      // Les recueils sont embarqués dans le JS : relever la limite pour qu'ils restent disponibles hors-ligne.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}', '**/*latin*.woff2'], maximumFileSizeToCacheInBytes: 20 * 1024 * 1024 },
    }),
  ],
})
