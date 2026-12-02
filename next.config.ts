import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PDF'te kullanılan yazı tipleri ve logo, çalışma anında dosyadan okunduğu için yayına dahil edilir
  outputFileTracingIncludes: {
    "/api/quote/export": ["./src/assets/fonts/**/*", "./public/logo.png"],
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
      },
    ],
  },
};

export default nextConfig;