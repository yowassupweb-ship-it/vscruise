/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_BASE_PATH || process.env.NEXT_PUBLIC_BASE_PATH || "";
const nextConfig = {
  ...(basePath ? { basePath } : {}),
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  reactStrictMode: true,
  devIndicators: false,
  outputFileTracingRoot: process.cwd(),
  /* Docker: минимальный standalone-образ (см. Dockerfile). */
  output: "standalone",
  // Обновлятор запускается напрямую в Node, вне бандла Next.js.
  outputFileTracingIncludes: {
    "/api/health": [
      "lib/cruises/quotes.mjs",
      "node_modules/{htmlparser2,domelementtype,domhandler,domutils,dom-serializer,entities}/**/*",
    ],
  },
  /* Фото теплоходов скачаны в public/assets/ships (scripts/infoflot/photos.mjs) и отдаются с нашего домена;
     remotePatterns - запасной путь для фото, которые не удалось скачать. Ресайз делает сам Next
     (WebP под ширину экрана), как в корпсайте. Только WebP - AVIF на слабом сервере дорог. */
  images: {
    formats: ["image/webp"],
    qualities: [60, 70, 72, 75, 80],
    /* 1200: контейнер сайта 1150 px, без этой ширины баннер брал 1440 (на треть тяжелее). */
    deviceSizes: [640, 828, 1080, 1200, 1440, 1920],
    imageSizes: [96, 256, 384, 480],
    minimumCacheTTL: 2678400,
    remotePatterns: [
      { protocol: "https", hostname: "booking.infoflot.com", pathname: "/Uploads/**" },
      { protocol: "https", hostname: "old.infoflot.com", pathname: "/Uploads/**" },
      { protocol: "https", hostname: "lavoyage.ru", pathname: "/**" },
    ],
  },
  async headers() {
    return [
      {
        /* Файлы lightspeed содержат хеш в имени — по адресу всегда одно и то же. */
        source: "/assets/data/:file((?:lightspeed|catalog)-[a-f0-9]{8}.*)",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        /* Фото теплоходов: имя = sha1 адреса источника, содержимое по имени не меняется. Без этого правила Next
           отдаёт public с max-age=0 и браузер перепроверяет каждое фото на каждом заходе. */
        source: "/assets/ships/:file",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        /* Шрифты, иконки и картинки оформления меняются редко и только вместе с релизом. */
        source: "/assets/:dir(fonts|icons|img|css)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/podbor-tura", destination: "/kruizy", permanent: true },
      { source: "/guide", destination: "/#faq", permanent: true },
      { source: "/about", destination: "/#o-kompanii", permanent: true },
      { source: "/contacts", destination: "/#home-contacts-section", permanent: true },
      { source: "/kruizy/iz-sankt-peterburg", destination: "/kruizy/iz-sankt-peterburga", permanent: true },
      { source: "/kruizy/iz-rostov-na-donu", destination: "/kruizy/iz-rostova-na-donu", permanent: true },
    ];
  },
};

export default nextConfig;
