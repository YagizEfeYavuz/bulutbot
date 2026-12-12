#!/usr/bin/env bash
# Tüm dağıtım dosyalarını release/ altına üretir (Linux makinede, wine + NSIS ile Windows kurulumu dahil).
# Çıktılar: AppImage, deb, latest-linux.yml, BulutBot_Kurulum_<sürüm>.exe, latest.yml
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(node -p "require('./package.json').version")
NSISDIR="${NSISDIR:-$HOME/.cache/electron-builder/nsis/nsis-3.0.4.1}"

echo "==> Sürüm $VERSION: ön yüz derleniyor"
npm run build

echo "==> Linux paketleri (AppImage + deb)"
npx electron-builder --linux

echo "==> Windows uygulama klasörü (win-unpacked)"
npx electron-builder --win --dir

# `--win --dir` app-update.yml üretmez; bu dosya olmadan electron-updater Windows'ta güncelleme arayamaz.
# Linux derlemesindeki dosya aynı `publish` ayarından üretilir.
cp release/linux-unpacked/resources/app-update.yml release/win-unpacked/resources/app-update.yml

echo "==> Windows kurulum dosyası (installer.nsi, wine altında makensis)"
NSISDIR="$NSISDIR" wine "$NSISDIR/makensis.exe" -DVERSION="$VERSION" installer.nsi

echo "==> Windows güncelleme manifesti (latest.yml)"
node scripts/generate-update-manifest.mjs

echo "Hazır:"
ls -la "release/BulutBot-$VERSION.AppImage" "release/bulutbot_${VERSION}_amd64.deb" \
       "release/BulutBot_Kurulum_$VERSION.exe" release/latest.yml release/latest-linux.yml
