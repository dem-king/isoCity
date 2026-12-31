const { withGTConfig } = require("gt-next/config");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  reactCompiler: true,
  // Keep the development badge from intercepting the mobile Select shortcut.
  devIndicators: false,
  output: "standalone",
  // 允许部署/验证时用独立目录构建，避免与本地 dev 的 .next 锁冲突；默认仍是 .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

module.exports = withGTConfig(nextConfig);
