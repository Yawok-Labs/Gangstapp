import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@gangstapp/api-client", "@gangstapp/collection"],
  // Don't let `next dev` write AGENTS.md into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
