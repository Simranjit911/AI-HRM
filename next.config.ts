import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  devIndicators:false,
  experimental: {
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
  },
  // pdf-parse/pdfjs-dist must run as native Node modules so pdfjs can import its
  // sibling worker file (pdf.worker.mjs) from node_modules instead of a bundled chunk.
  serverExternalPackages: ["pdf-parse", "pdfjs-dist"],
}

export default nextConfig
