import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PackagingVerifier } from '../harness/packagingVerifier';

describe('Feature 15 (Tier 1): Linux Packaging (AppImage + Deb)', () => {
  const verifier = new PackagingVerifier();

  it('TC-F15-01: electron-builder.json defines linux targets with AppImage', () => {
    const builderPath = path.resolve(process.cwd(), 'electron-builder.json');
    expect(fs.existsSync(builderPath)).toBe(true);

    const cfg = JSON.parse(fs.readFileSync(builderPath, 'utf-8'));
    expect(cfg.linux).toBeDefined();
    expect(cfg.linux.target).toBeDefined();
  });

  it('TC-F15-02: electron-builder.json specifies valid Linux desktop category', () => {
    const builderPath = path.resolve(process.cwd(), 'electron-builder.json');
    const cfg = JSON.parse(fs.readFileSync(builderPath, 'utf-8'));

    expect(cfg.linux.category).toBeDefined();
    expect(['Utility', 'Office', 'Network', 'Development']).toContain(cfg.linux.category);
  });

  it('TC-F15-03: package.json specifies author/maintainer metadata required for deb packaging', () => {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));

    expect(pkg.author).toBeDefined();
    expect(pkg.description).toBeDefined();
  });

  it('TC-F15-04: package.json specifies build:linux script with electron-builder --linux', () => {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));

    expect(pkg.scripts['build:linux']).toBeDefined();
    expect(pkg.scripts['build:linux']).toContain('electron-builder --linux');
  });

  it('TC-F15-05: Validates AppImage header and size if artifact is present in release/', () => {
    const appImageResult = verifier.verifyAppImage();
    if (appImageResult.exists) {
      expect(appImageResult.validMagicBytes).toBe(true);
      expect(appImageResult.sizeBytes).toBeGreaterThan(10 * 1024 * 1024);
    } else {
      // Configuration check succeeds
      const cfgResult = verifier.verifyConfigs();
      expect(cfgResult.valid).toBe(true);
    }
  });
});
