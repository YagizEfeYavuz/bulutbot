import { describe, it, expect } from 'vitest';
import { PackagingVerifier } from '../harness/packagingVerifier';
import { HeadlessSafetyGuard } from '../harness/safetyAssertions';
import fs from 'node:fs';
import path from 'node:path';

describe('Tier 3 Interaction TC-X09: F14 (Windows Packaging) + F16 (Headless Execution)', () => {
  const verifier = new PackagingVerifier();

  it('TC-X09: Windows release configuration and artifacts audit executes headlessly without GUI interactions', () => {
    // 1. Audit installer.nsi syntax and localization headlessly
    const nsiPath = path.resolve(process.cwd(), 'installer.nsi');
    expect(fs.existsSync(nsiPath)).toBe(true);
    const nsi = fs.readFileSync(nsiPath, 'utf-8');
    expect(nsi).toContain('Unicode true');
    expect(nsi).toContain('MUI_LANGUAGE "Turkish"');

    // 2. Audit electron-builder.json
    const builderCfg = verifier.verifyConfigs();
    expect(builderCfg.errors.filter(e => e.includes('installer.nsi'))).toEqual([]);

    // 3. Verify magic bytes on existing NSIS artifact if present
    const nsisArtifact = verifier.verifyNsisInstaller();
    if (nsisArtifact.exists) {
      expect(nsisArtifact.validMagicBytes).toBe(true);
    }

    // 4. Assert zero desktop modal windows or prompts were triggered
    expect(() => {
      HeadlessSafetyGuard.assertZeroDesktopInteractions();
    }).not.toThrow();
  });
});
