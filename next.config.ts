import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';

function resolveApiConnectOrigins(): string[] {
  const rawApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!rawApiUrl) return [];
  try {
    const parsed = new URL(rawApiUrl);
    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return [parsed.origin, `${wsProtocol}//${parsed.host}`];
  } catch {
    return [];
  }
}

const apiOrigins = resolveApiConnectOrigins();
const connectSrc = isProd
  ? [
      "'self'",
      ...apiOrigins,
      'https://fcmregistrations.googleapis.com',
      'https://firebaseinstallations.googleapis.com',
      ...(apiOrigins.length ? [] : ['https:', 'wss:']),
    ].join(' ')
  : "'self' https: http: wss: ws:";

const cspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https:${isProd ? '' : ' http:'}`,
  "font-src 'self' data:",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  'frame-src https://www.openstreetmap.org',
  `connect-src ${connectSrc}`,
].join('; ');

const nextConfig: NextConfig = {
  agentRules: false,
  devIndicators: false,
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  allowedDevOrigins: ['192.168.*.*'],
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { value: 'DENY', key: 'X-Frame-Options' },
          { value: 'nosniff', key: 'X-Content-Type-Options' },
          { value: cspDirectives, key: 'Content-Security-Policy' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), geolocation=(self)',
          },
          ...(isProd
            ? [
                {
                  key: 'Strict-Transport-Security',
                  value: 'max-age=31536000; includeSubDomains',
                },
              ]
            : []),
        ],
      },
    ];
  },
};

export default nextConfig;
