import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const config: NextConfig = {
  // Build into a staging dir for zero-downtime deploys (scripts/deploy.sh)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
};

export default createNextIntlPlugin("./src/i18n/request.ts")(config);
