import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Unlisted games stay out of every public build: the code, the name and the link to them.
// They are only included on your own machine (npm run dev) and in Vercel's preview copies,
// which ask for a Vercel sign-in.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  define: {
    __UNLISTED_GAMES__: JSON.stringify(command === 'serve' || process.env.VERCEL_ENV === 'preview'),
  },
  // scripts/prerender.mjs reads this to find each page's own files, then removes it
  build: { manifest: true },
}))
