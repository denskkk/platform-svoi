/** @type {import('next').NextConfig} */
const siteHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://sviydlyasvoih.com.ua').hostname
  } catch {
    return 'sviydlyasvoih.com.ua'
  }
})()

const nextConfig = {
  reactStrictMode: true,
  
  // КРИТИЧНО: Увімкнути instrumentation для error handlers
  experimental: {
    instrumentationHook: true,
  },

  // Не блокувати production build через ESLint помилки
  eslint: {
    ignoreDuringBuilds: true,
  },
  
  // Оптимізація зображень
  // Замінено deprecated `images.domains` на `images.remotePatterns`
  images: {
    // Дозволяємо зображення з боєвого домену та localhost (dev)
    remotePatterns: [
      { protocol: 'https', hostname: siteHost },
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'https', hostname: 'localhost' },
    ],
    formats: ['image/avif', 'image/webp'], // Сучасні формати для меншого розміру
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840], // Responsive sizes
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384], // Icon sizes
    minimumCacheTTL: 60 * 60 * 24 * 30, // Cache на 30 днів
  },

  // Compression для production
  compress: true,

  // Оптимізація JavaScript
  swcMinify: true,

  // Production optimizations
  poweredByHeader: false, // Приховати "X-Powered-By: Next.js" (безпека)
  
  // Оптимізація bundle size
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'], // Залишити error та warn
    } : false,
  },

  // Файли, завантажені користувачами вже після збірки, Next.js зі `public/` не віддає —
  // тому /uploads/* віддається через API-роут (див. src/app/api/uploads).
  async rewrites() {
    return {
      // Файли для відкриття посилань у застосунку (iOS universal links / Android app links)
      beforeFiles: [
        { source: '/.well-known/apple-app-site-association', destination: '/api/well-known/aasa' },
        { source: '/apple-app-site-association', destination: '/api/well-known/aasa' },
        { source: '/.well-known/assetlinks.json', destination: '/api/well-known/assetlinks' },
      ],
      fallback: [
        { source: '/uploads/:path*', destination: '/api/uploads/:path*' },
      ],
    };
  },

  // Headers для кешування та безпеки
  async headers() {
    return [
      {
        source: '/:path*.{jpg,jpeg,png,gif,webp,avif,svg,ico}',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/sw.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      // Security headers для всіх сторінок
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), geolocation=(self), payment=()'
          },
          // A full script-src policy is deliberately not set (Next.js inlines bootstrap scripts);
          // these directives block clickjacking, <base> hijacking and plugin content without affecting the app.
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'"
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000'
          },
        ],
      },
    ];
  },
}

module.exports = nextConfig

