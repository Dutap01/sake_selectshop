import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cpSync } from 'node:fs'

/**
 * 디자인가이드 · 화면명세서 (assets/design-system/*.html) 는 css · js 를 상대 주소로 직접 읽는 독립 페이지라
 * 번들하지 않고 그대로 dist/assets/design-system 으로 복사한다 (개발 서버에서는 같은 주소로 바로 열림).
 */
function copyDesignSystem() {
  return {
    name: 'copy-design-system',
    apply: 'build' as const,
    closeBundle() {
      cpSync(fileURLToPath(new URL('./assets/design-system', import.meta.url)), fileURLToPath(new URL('./dist/assets/design-system', import.meta.url)), { recursive: true })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), copyDesignSystem()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@assets': fileURLToPath(new URL('./assets', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (/recharts|d3-|victory-vendor|@reduxjs|immer|reselect/.test(id)) return 'charts'
          if (/qrcode/.test(id)) return 'qrcode'
          if (/react-router/.test(id)) return 'router'
          if (/[\\/]react(-dom)?[\\/]|scheduler/.test(id)) return 'react'
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  server: {
    port: 5173,
    // 시연 모드가 backend/src/main/resources/recommend.json 을 읽으므로 상위 폴더 허용
    fs: { allow: ['..'] },
    // 개발 시 /api 요청은 Spring(8080)으로 전달
    proxy: { '/api': 'http://localhost:8080' },
  },
})
