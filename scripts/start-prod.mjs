#!/usr/bin/env node
/**
 * 生产启动脚本（供部署环境与本地 `npm start` 使用）
 *
 * 优先使用随项目上传的预构建产物 `deploy-build/`（`NEXT_DIST_DIR=deploy-build npm run build` 生成），
 * 其次使用本地 `.next/`；两者都没有时才现场构建。
 * 这样部署沙箱无需在启动阶段构建，能在探测窗口内立刻监听 PORT；本地 `npm start` 行为不变。
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = ['deploy-build', '.next'].find((dir) => existsSync(path.join(root, dir, 'BUILD_ID')));
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const env = { ...process.env, NEXT_DIST_DIR: distDir ?? '.next' };

if (!distDir) {
  console.log('[start] 未找到构建产物，先执行 next build ...');
  const build = spawnSync(process.execPath, [nextBin, 'build'], { cwd: root, env, stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const child = spawn(process.execPath, [nextBin, 'start'], { cwd: root, env, stdio: 'inherit' });
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => child.kill(sig));
}
