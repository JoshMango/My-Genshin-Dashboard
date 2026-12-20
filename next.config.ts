import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: process.env.PLAYWRIGHT_TEST === "1" ? false : undefined,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "enka.network", pathname: "/ui/**" },
    ],
  },
};

export default config;
