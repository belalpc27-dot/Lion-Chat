import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const publicDir = path.join(rootDir, 'public');
const distDir = path.join(rootDir, 'dist');

if (!fs.existsSync(distDir)) {
  throw new Error('dist/ directory not found. Run `npx vite build` first.');
}

let copiedFiles = 0;
let copiedBytes = 0;

function copyDirRecursive(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
      continue;
    }
    if (entry.name.endsWith('.map')) continue;
    fs.copyFileSync(srcPath, destPath);
    copiedFiles++;
    copiedBytes += fs.statSync(srcPath).size;
  }
}

if (fs.existsSync(publicDir)) {
  copyDirRecursive(publicDir, distDir);
}

// Never bundle server backend artifact into Android APK
const serverBundle = path.join(distDir, 'server.cjs');
if (fs.existsSync(serverBundle)) {
  fs.rmSync(serverBundle, { force: true });
}

// Drop .nomedia markers so Android Gallery / Studio apps never index bundled app media
const mediaDirsForNoMedia = [
  '.',
  'gifts',
  'store',
  'medals',
  'staff-cosmetics',
  'vip',
  'vip-royal',
  'images',
  'emojis',
  'assets',
  'entrances',
  'audio',
  'sounds',
  'alpha',
  'svga',
];
for (const rel of mediaDirsForNoMedia) {
  const dir = rel === '.' ? distDir : path.join(distDir, rel);
  if (fs.existsSync(dir)) {
    const marker = path.join(dir, '.nomedia');
    if (!fs.existsSync(marker)) {
      fs.writeFileSync(marker, '');
    }
  }
}

const mb = (copiedBytes / (1024 * 1024)).toFixed(1);
console.log(`Bundled ${copiedFiles} public assets (${mb} MB) into dist/ with .nomedia Gallery protection.`);
