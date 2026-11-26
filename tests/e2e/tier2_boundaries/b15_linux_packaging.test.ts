import { describe, it, expect } from 'vitest';
import { PackagingVerifier } from '../harness/packagingVerifier';

describe('Feature 15 (Tier 2): Linux Packaging Boundary Cases', () => {
  const verifier = new PackagingVerifier();

  it('TC-B15-01: Verifier reports file not found gracefully when inspecting missing deb package', () => {
    const res = verifier.verifyDebPackage('release/farebot_missing_99.deb');
    expect(res.exists).toBe(false);
    expect(res.validMagicBytes).toBe(false);
  });

  it('TC-B15-02: AppImage validator rejects plain text files as invalid ELF AppImage', () => {
    const res = verifier.verifyAppImage('package.json');
    expect(res.exists).toBe(true);
    expect(res.validMagicBytes).toBe(false);
  });

  it('TC-B15-03: Deb validator rejects non-ar files as invalid Debian package', () => {
    const res = verifier.verifyDebPackage('package.json');
    expect(res.exists).toBe(true);
    expect(res.validMagicBytes).toBe(false);
    expect(res.details).toContain('Invalid ar/deb header');
  });

  it('TC-B15-04: Verifier checks electron-builder.json linux configuration integrity', () => {
    const cfgResult = verifier.verifyConfigs();
    expect(cfgResult.errors.filter(e => e.includes('AppImage'))).toEqual([]);
  });

  it('TC-B15-05: Existing AppImage artifact satisfies ELF magic bytes if present in release/', () => {
    const appImage = verifier.verifyAppImage();
    if (appImage.exists) {
      expect(appImage.validMagicBytes).toBe(true);
      expect(appImage.details).toContain('Valid Type 2 AppImage');
    } else {
      expect(appImage.exists).toBe(false);
    }
  });
});
