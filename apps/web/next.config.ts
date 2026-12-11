import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The Postgres driver loads optional native code at run time; keep it out of the bundle.
  serverExternalPackages: ["pg"],
};

export default config;
