/// <reference types="vite/client" />

declare module '*.css' {
  const content: string
  export default content
}

/** True only where unlisted games may be seen: local development and Vercel previews. See vite.config.ts. */
declare const __UNLISTED_GAMES__: boolean
