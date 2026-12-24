import type { NextConfig } from "next";
import path from "node:path";
const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: { cpus: 2 },
  outputFileTracingIncludes: { "/*": ["./drizzle/*.sql"] },
  webpack(config, { webpack }) {
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(
        /^@\/db\/runtime$/,
        path.resolve("infra/vercel/runtime.ts"),
      ),
    );
    return config;
  },
};
export default nextConfig;
