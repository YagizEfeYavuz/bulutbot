import { describe, it, expect } from 'vitest';
import { PackagingVerifier } from '../harness/packagingVerifier';
import { HeadlessSafetyGuard } from '../harness/safetyAssertions';
import fs from 'node:fs';
import path from 'node:path';

describe('Tier 3 Interaction TC-X10: F15 (Linux Packaging) + F16 (Headless Execution)', () => {
  const verifier = new PackagingVerifier();

  it('TC-X10: Linux release configuration and AppImage audit executes headlessly without GUI interactions', () => {
    // 1. Audit electron-builder.json linux section
    const builderPath = path.resolve(process.cwd(), 'electron-builder.json');
    expect(fs.existsSync(builderPath)).toBe(true);

    const cfg = JSON.parse(fs.readFileSync(builderPath, 'utf-8'));
    expect(cfg.linux).toBeDefined();

    // 2. Audit AppImage artifact magic bytes if present
    const appImage = verifier.verifyAppImage();
    if (appImage.exists) {
      expect(appImage.validMagicBytes).toBe(true);
    }

    // 3. Assert zero desktop modal windows or prompts were triggered
    expect(() => {
      HeadlessSafetyGuard.assertZeroDesktopInteractions();
    }).not.toThrow();
  });
});
