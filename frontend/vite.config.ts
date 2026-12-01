import path from 'path'
import fs from 'fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vite'

// HTTPS lokal opsional lewat env var lokal (VITE_DEV_TLS_KEY / VITE_DEV_TLS_CERT).
// Menggunakan @vitejs/plugin-basic-ssl otomatis menghasilkan sertifikat aman.
const keyPath = process.env.VITE_DEV_TLS_KEY || ''
const certPath = process.env.VITE_DEV_TLS_CERT || ''
const hasLocalCert = Boolean(keyPath && certPath && fs.existsSync(keyPath) && fs.existsSync(certPath))

// https://vite.dev/config/
export default defineConfig(({ isPreview }) => ({
  plugins: [
    react(),
    tailwindcss(),
    ...(!isPreview && !hasLocalCert ? [basicSsl()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'sukaketemu.svg', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'SukaKetemu: Barang Hilang UIN Suka',
        short_name: 'SukaKetemu',
        description: 'Sistem pelaporan & penemuan barang hilang civitas kampus UIN Sunan Kalijaga',
        theme_color: '#155E38',
        background_color: '#F8FAFC',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname === '/api/reports',
            method: 'POST',
            handler: 'NetworkOnly',
            options: {
              backgroundSync: {
                name: 'sukaketemu-reports-queue',
                options: {
                  maxRetentionTime: 24 * 60,
                },
              },
            },
          },
          {
            urlPattern: ({ url, request }) => {
              if (request.method !== 'GET') return false
              if (request.headers.has('authorization')) return false
              if (!url.pathname.startsWith('/api')) return false
              const sensitivePrefixes = [
                '/api/auth',
                '/api/claims',
                '/api/users',
                '/api/my-reports',
                '/api/otp',
                '/api/admin',
              ]
              return !sensitivePrefixes.some((prefix) => url.pathname.startsWith(prefix))
            },
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24,
              },
              networkTimeoutSeconds: 5,
            },
          },
          {
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'images-cache',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    host: process.env.VITE_DEV_HOST || 'localhost',
    ...(hasLocalCert
      ? { https: { key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) } }
      : {}),
  },
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/dexie')) return 'dexie'
          if (id.includes('node_modules/qrcode.react')) return 'qr'
          if (id.includes('node_modules/leaflet')) return 'leaflet'
        },
      },
    },
  },
}))

