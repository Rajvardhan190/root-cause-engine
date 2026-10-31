import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
 * Content-Security-Policy for the built website: scripts may only come from
 * this site itself, so injected code (XSS) can't run, and the page may only
 * talk to its own API. Fonts come from Google Fonts. Images may be data: URLs
 * (the two-step login QR code). The only outside code allowed is Razorpay's
 * checkout (its script, its payment window and its error reporting). Set
 * VITE_API_ORIGIN when the API is hosted on a different address than the website.
 */
function contentSecurityPolicy(apiOrigin: string): string {
  return [
    "default-src 'self'",
    "script-src 'self' https://checkout.razorpay.com",
    "frame-src https://api.razorpay.com https://checkout.razorpay.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data:",
    `connect-src 'self' https://lumberjack.razorpay.com${apiOrigin ? ` ${apiOrigin}` : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join('; ')
}

/** Adds the policy to index.html in production builds only (development needs Vite's inline helper script). */
function securityPolicy(apiOrigin: string): Plugin {
  return {
    name: 'rce-content-security-policy',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(apiOrigin)}" />`,
      )
    },
  }
}

/** Safe headers for every page (development and `vite preview`). */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  // SAMEORIGIN rather than DENY so the app can still preview its own pages; hosting uses DENY (public/_headers).
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // payment is allowed for Razorpay's window only (UPI / card wallets use it).
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(self "https://api.razorpay.com")',
}

/**
 * Forward any request the app makes to "/api/..." to the Spring Boot backend
 * on port 8080, so the frontend calls the API with plain relative paths.
 *
 * The browser sees one site, so its Origin header is dropped on the way to the
 * backend: otherwise a visit through a share link (SHARE-ONLINE.bat, a
 * random *.trycloudflare.com address) would be refused by the backend's CORS
 * check as a "foreign" site. Sign-in uses a token header, not cookies, so this
 * opens no cross-site hole.
 */
const API_PROXY = {
  '/api': {
    target: 'http://localhost:8080',
    changeOrigin: true,
    // Pass the visitor's address on (X-Forwarded-For), so the backend's per-visitor login limits work
    // through this proxy and through a share link, instead of everyone counting as "localhost".
    xfwd: true,
    configure: (proxy: { on: (event: 'proxyReq', fn: (req: { removeHeader: (name: string) => void }) => void) => void }) => {
      proxy.on('proxyReq', (req) => req.removeHeader('origin'))
    },
  },
}

/** Temporary share links from SHARE-ONLINE.bat (Cloudflare quick tunnels). */
const SHARE_HOSTS = ['.trycloudflare.com']

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), tailwindcss(), securityPolicy(env.VITE_API_ORIGIN ?? '')],
    server: {
      headers: SECURITY_HEADERS,
      allowedHosts: SHARE_HOSTS,
      proxy: API_PROXY,
    },
    preview: {
      headers: SECURITY_HEADERS,
      allowedHosts: SHARE_HOSTS,
      proxy: API_PROXY,
    },
  }
})
