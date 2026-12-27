/** Build-time entry: scripts/prerender.mjs renders these pages to HTML files. Not shipped to the browser. */
import { StrictMode } from 'react'
import { StaticRouter } from 'react-router-dom'
import { AppRoutes } from './App'

export { APP_SHELL, MATCH_SHELL, NOT_FOUND, PAGES, headHtml, sitemapXml } from './config/seo'

export function createPage(path: string) {
  return (
    <StrictMode>
      <StaticRouter location={path}>
        <AppRoutes />
      </StaticRouter>
    </StrictMode>
  )
}
