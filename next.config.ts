import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow external images returned by fal storage/CDN to be rendered cleanly.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
