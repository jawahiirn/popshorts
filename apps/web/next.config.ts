import type { NextConfig } from "next";

// No `env` entry here, ever: it copies values into the browser bundle.
const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@popshorts/ui", "@popshorts/video", "@popshorts/core", "@popshorts/db", "@popshorts/pipeline", "@popshorts/providers", "@popshorts/storage"],
};

export default config;
