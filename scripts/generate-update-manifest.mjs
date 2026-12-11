// electron-updater için Windows güncelleme manifestini (latest.yml) üretir.
// electron-builder'ın NSIS hedefi yerine installer.nsi ile üretilen kurulum dosyası için gereklidir.
//
// Kullanım: node scripts/generate-update-manifest.mjs [kurulum.exe] [çıktı-klasörü]
// Varsayılan: release/BulutBot_Kurulum_<sürüm>.exe  ->  release/latest.yml
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function buildManifest({ version, fileName, sizeBytes, sha512, releaseDate = new Date().toISOString() }) {
  return [
    `version: ${version}`,
    'files:',
    `  - url: ${fileName}`,
    `    sha512: ${sha512}`,
    `    size: ${sizeBytes}`,
    `path: ${fileName}`,
    `sha512: ${sha512}`,
    `releaseDate: '${releaseDate}'`,
    ''
  ].join('\n');
}

export function sha512Base64(filePath) {
  const hash = crypto.createHash('sha512');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('base64');
}

export function generateManifestFor(exePath, outDir = path.dirname(exePath)) {
  const version = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf-8')).version;
  const fileName = path.basename(exePath);
  if (!fileName.includes(version)) {
    throw new Error(`"${fileName}" package.json sürümünü (${version}) içermiyor; önce kurulum dosyasını yeniden derleyin.`);
  }
  const manifest = buildManifest({
    version,
    fileName,
    sizeBytes: fs.statSync(exePath).size,
    sha512: sha512Base64(exePath)
  });
  const out = path.join(outDir, 'latest.yml');
  fs.writeFileSync(out, manifest, 'utf-8');
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const version = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf-8')).version;
  const exe = process.argv[2] ?? path.join('release', `BulutBot_Kurulum_${version}.exe`);
  if (!fs.existsSync(exe)) {
    console.error(`Kurulum dosyası bulunamadı: ${exe}`);
    process.exit(1);
  }
  console.log(`Yazıldı: ${generateManifestFor(exe, process.argv[3])}`);
}
