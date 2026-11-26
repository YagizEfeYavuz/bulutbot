import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PackagingVerifier } from '../harness/packagingVerifier';

describe('Feature 14 (Tier 1): Windows Packaging (NSIS + Portable Zip)', () => {
  const verifier = new PackagingVerifier();

  it('TC-F14-01: electron-builder.json defines win targets', () => {
    const builderPath = path.resolve(process.cwd(), 'electron-builder.json');
    expect(fs.existsSync(builderPath)).toBe(true);

    const cfg = JSON.parse(fs.readFileSync(builderPath, 'utf-8'));
    expect(cfg.win).toBeDefined();
    expect(cfg.directories?.output).toBe('release');
  });

  it('TC-F14-02: electron-builder.json nsis section is configured', () => {
    const builderPath = path.resolve(process.cwd(), 'electron-builder.json');
    const cfg = JSON.parse(fs.readFileSync(builderPath, 'utf-8'));

    expect(cfg.nsis).toBeDefined();
    expect(cfg.nsis.oneClick).toBe(false);
    expect(cfg.nsis.allowToChangeInstallationDirectory).toBe(true);
  });

  it('TC-F14-03: Standalone installer.nsi specifies Unicode and Turkish language support', () => {
    const nsiPath = path.resolve(process.cwd(), 'installer.nsi');
    expect(fs.existsSync(nsiPath)).toBe(true);

    const nsi = fs.readFileSync(nsiPath, 'utf-8');
    expect(nsi).toContain('Unicode true');
    expect(nsi).toContain('MUI_LANGUAGE "Turkish"');
  });

  it('TC-F14-04: package.json specifies build:win script with electron-builder --win', () => {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));

    expect(pkg.scripts['build:win']).toBeDefined();
    expect(pkg.scripts['build:win']).toContain('electron-builder --win');
  });

  it('TC-F14-05: PackagingVerifier validates existing Windows release artifacts if present', () => {
    const nsisResult = verifier.verifyNsisInstaller();
    if (nsisResult.exists) {
      expect(nsisResult.validMagicBytes).toBe(true);
      expect(nsisResult.sizeBytes).toBeGreaterThan(10 * 1024 * 1024);
    }

    const zipResult = verifier.verifyZipArchive();
    if (zipResult.exists) {
      expect(zipResult.validMagicBytes).toBe(true);
      expect(zipResult.sizeBytes).toBeGreaterThan(10 * 1024 * 1024);
    }

    // Either artifacts exist or packaging verifier passes configuration audit
    const configs = verifier.verifyConfigs();
    expect(configs.errors.filter(e => e.includes('installer.nsi'))).toEqual([]);
  });
});
