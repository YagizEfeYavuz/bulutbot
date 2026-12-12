// @vitest-environment node
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PackagingVerifier } from '../harness/packagingVerifier';

const root = process.cwd();
const verifier = new PackagingVerifier(root);
const readJson = (f: string) => JSON.parse(fs.readFileSync(path.resolve(root, f), 'utf-8'));

// Artefakt bulunamazsa test "geçti" değil "atlandı" olarak görünür (sessizce yeşil olmaz).
const nsis = verifier.verifyNsisInstaller();
const msi = verifier.verifyMsi();
const appImage = verifier.verifyAppImage();
const deb = verifier.verifyDebPackage();

describe('Feature 14 (Tier 1): packaging configuration', () => {
  const cfg = readJson('electron-builder.json');
  const pkg = readJson('package.json');

  it('TC-F14-01: config audit finds no errors (outputs, targets, packaged folders, installer.nsi)', () => {
    expect(verifier.verifyConfigs().errors).toEqual([]);
  });

  it('TC-F14-02: Windows targets include nsis and msi; NSIS lets the user choose the install dir', () => {
    const targets = cfg.win.target.map((t: any) => t.target ?? t);
    expect(targets).toEqual(expect.arrayContaining(['nsis', 'msi']));
    expect(cfg.nsis.oneClick).toBe(false);
    expect(cfg.nsis.allowToChangeInstallationDirectory).toBe(true);
  });

  it('TC-F14-03: Linux targets include AppImage and deb, with maintainer metadata required for deb', () => {
    const targets = cfg.linux.target.map((t: any) => t.target ?? t);
    expect(targets).toEqual(expect.arrayContaining(['AppImage', 'deb']));
    expect(['Utility', 'Office', 'Network', 'Development']).toContain(cfg.linux.category);
    expect(cfg.linux.maintainer).toMatch(/.+ <.+@.+>/);
    expect(pkg.author).toBeTruthy();
  });

  it('TC-F14-04: build scripts invoke electron-builder for the right platforms', () => {
    expect(pkg.scripts['build:win']).toContain('electron-builder --win');
    expect(pkg.scripts['build:linux']).toContain('electron-builder --linux');
  });

  it('TC-F14-05: every file the main process requires is inside the packaged electron/** folder', () => {
    const main = fs.readFileSync(path.resolve(root, 'electron/main.cjs'), 'utf-8');
    const localRequires = [...main.matchAll(/require\('(\.\/[^']+)'\)/g)].map((m) => m[1]);
    expect(localRequires.length).toBeGreaterThan(0);
    for (const rel of localRequires) {
      expect(fs.existsSync(path.resolve(root, 'electron', rel)), `${rel} eksik`).toBe(true);
    }
    expect(cfg.files).toContain('electron/**/*');
  });

  it('TC-F14-05c: the unpacked Windows app ships app-update.yml matching the publish config (else the updater cannot work)', () => {
    const f = path.resolve(root, 'release/win-unpacked/resources/app-update.yml');
    if (!fs.existsSync(f)) return; // derlenmemişse atla
    const yml = fs.readFileSync(f, 'utf-8');
    const pub = JSON.parse(fs.readFileSync(path.resolve(root, 'electron-builder.json'), 'utf-8')).publish[0];
    expect(yml).toContain(`owner: ${pub.owner}`);
    expect(yml).toContain(`repo: ${pub.repo}`);
    expect(yml).toContain('provider: github');
  });

  it('TC-F14-05b: installer.nsi version matches package.json and handles silent updater installs', () => {
    const nsi = fs.readFileSync(path.resolve(root, 'installer.nsi'), 'utf-8');
    expect(nsi).toContain(`!define VERSION "${pkg.version}"`);
    expect(nsi).toContain('OutFile "release\\BulutBot_Kurulum_${VERSION}.exe"');
    // electron-updater sessiz kurar ve --force-run ile uygulamanın yeniden açılmasını bekler
    expect(nsi).toMatch(/\$\{Silent\}[\s\S]*--force-run[\s\S]*Exec/);
  });

  it('TC-F14-06: publish target matches the repository the README links to', () => {
    const readme = fs.readFileSync(path.resolve(root, 'README.md'), 'utf-8');
    const p = cfg.publish[0];
    expect(readme).toContain(`github.com/${p.owner}/${p.repo}`);
  });
});

describe('Feature 14b (Tier 1): artifact verifier rejects wrong files', () => {
  it('TC-F14-07: missing files are reported as missing, not valid', () => {
    for (const res of [
      verifier.verifyNsisInstaller('release/nope.exe'),
      verifier.verifyZipArchive('release/nope.zip'),
      verifier.verifyDebPackage('release/nope.deb'),
      verifier.verifyMsi('release/nope.msi')
    ]) {
      expect(res.exists).toBe(false);
      expect(res.validMagicBytes).toBe(false);
    }
  });

  it('TC-F14-08: a plain-text file is rejected by every magic-byte validator', () => {
    expect(verifier.verifyNsisInstaller('package.json').validMagicBytes).toBe(false);
    expect(verifier.verifyZipArchive('package.json').validMagicBytes).toBe(false);
    expect(verifier.verifyAppImage('package.json').validMagicBytes).toBe(false);
    expect(verifier.verifyDebPackage('package.json').validMagicBytes).toBe(false);
    expect(verifier.verifyMsi('package.json').validMagicBytes).toBe(false);
  });
});

describe('Feature 14c (Tier 1): current release artifacts (skipped when not built)', () => {
  const version = readJson('package.json').version;

  it.skipIf(!nsis.exists)('TC-F14-09: newest NSIS installer is a real Nullsoft PE for this version', () => {
    expect(nsis.validMagicBytes, nsis.details).toBe(true);
    expect(nsis.sizeBytes).toBeGreaterThan(50 * 1024 * 1024);
    expect(path.basename(nsis.path)).toContain(version);
  });

  it.skipIf(!msi.exists)('TC-F14-10: newest MSI is a real OLE2 installer for this version', () => {
    expect(msi.validMagicBytes, msi.details).toBe(true);
    expect(path.basename(msi.path)).toContain(version);
  });

  it.skipIf(!appImage.exists)('TC-F14-11: newest AppImage is a real type-2 AppImage for this version', () => {
    expect(appImage.validMagicBytes, appImage.details).toBe(true);
    expect(appImage.sizeBytes).toBeGreaterThan(50 * 1024 * 1024);
    expect(path.basename(appImage.path)).toContain(version);
  });

  it.skipIf(!deb.exists)('TC-F14-12: newest .deb is a real Debian archive for this version', () => {
    expect(deb.validMagicBytes, deb.details).toBe(true);
    expect(path.basename(deb.path)).toContain(version);
  });
});
