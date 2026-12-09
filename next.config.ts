import type { NextConfig } from "next";

/**
 * Security headers for every response.
 *
 * Vemirix keeps its API tokens in localStorage (see `src/lib/api/tokens.ts`),
 * so an injected script on this origin could read them. The CSP below is the
 * mitigation that file names: scripts only from this origin, network calls
 * only to this origin and the configured API, no plugins, no framing.
 *
 * `script-src` still allows inline scripts: Next.js streams its hydration data
 * in inline <script> tags, and the pages are prerendered statically, so a
 * per-request nonce is not available. Blocking every third-party script host
 * and every unexpected `connect-src` is what this buys.
 */
function apiOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

/**
 * Where a PDF report can be fetched from besides the API. With
 * `STORAGE_BACKEND=s3` the API answers the report request with a 302 to a
 * presigned object-storage URL, and the browser follows it with fetch, so
 * that host must be in `connect-src`. AWS S3 and Cloudflare R2 are allowed by
 * default; set `NEXT_PUBLIC_REPORT_STORAGE_ORIGIN` for anything else (MinIO).
 */
function storageOrigins(): string[] {
  const defaults = ["https://*.amazonaws.com", "https://*.r2.cloudflarestorage.com"];
  const extra = process.env.NEXT_PUBLIC_REPORT_STORAGE_ORIGIN;
  if (!extra) return defaults;
  try {
    return [...defaults, new URL(extra).origin];
  } catch {
    return defaults;
  }
}

const isDev = process.env.NODE_ENV !== "production";

function contentSecurityPolicy(): string {
  const api = apiOrigin();
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Dev mode needs eval for React Refresh.
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://avatars.githubusercontent.com"],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      ...(api ? [api] : []),
      ...storageOrigins(),
      ...(isDev ? ["ws:"] : []),
    ],
    "frame-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([k, v]) => `${k} ${v.join(" ")}`)
    .join("; ");
}

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy() },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

/**
 * The ArchLens viewer (public/archlens), shown on the scan page in a sandboxed
 * iframe. It may be framed by this site only, runs only its own scripts (no
 * inline ones), and has no network access: the map arrives by postMessage.
 */
const archlensHeaders = [
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'none'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "frame-ancestors 'self'",
    ].join("; "),
  },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Later entries win for the same header: the viewer may be framed by us.
      { source: "/archlens/:path*", headers: archlensHeaders },
      // The dashboard and the OAuth callback are private and client-rendered:
      // nothing there is worth indexing, and a callback URL carries a code.
      {
        source: "/(app|auth)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
