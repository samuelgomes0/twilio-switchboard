import { AREA_REDIRECTS } from "./lib/route-migrations.mjs"

/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  serverExternalPackages: ["twilio"],
  async redirects() {
    return Object.entries(AREA_REDIRECTS).map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }))
  },
}

export default nextConfig
