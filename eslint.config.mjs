import nextConfig from "eslint-config-next";

const config = [
  ...nextConfig,
  // Compiled Three.js viewer and image data. Their sources in
  // scripts/isocity-realistic/ are still linted.
  { ignores: ['public/assets/isocity-realistic/viewer.js', 'public/assets/isocity-realistic/references.js'] },
];

export default config;
