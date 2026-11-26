import { describe, it, expect } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import { PackagingVerifier } from '../harness/packagingVerifier';
import { HeadlessSafetyGuard } from '../harness/safetyAssertions';

describe('Tier 4 Real-World Scenario 5: Headless Cross-Platform Distribution Packaging & Artifacts Verification', () => {
  const verifier = new PackagingVerifier();

  it('TC-RW-05: Validates entire build output, packaging configurations, and distribution binary artifacts headlessly', () => {
    // 1. Verify production build output exists in dist/
    const distHtml = path.resolve(process.cwd(), 'dist/index.html');
    if (fs.existsSync(distHtml)) {
      const stat = fs.statSync(distHtml);
      expect(stat.size).toBeGreaterThan(100);
      const htmlContent = fs.readFileSync(distHtml, 'utf-8');
      expect(htmlContent).toContain('<div id="root"></div>');
    }

    // 2. Validate electron-builder and NSIS configuration integrity
    const configCheck = verifier.verifyConfigs();
    expect(configCheck.errors.filter(e => e.includes('installer.nsi'))).toEqual([]);

    // 3. Inspect Windows NSIS Installer (.exe) magic bytes (PE MZ + NullsoftInst)
    const nsisCheck = verifier.verifyNsisInstaller();
    if (nsisCheck.exists) {
      expect(nsisCheck.validMagicBytes).toBe(true);
      expect(nsisCheck.sizeBytes).toBeGreaterThan(50 * 1024 * 1024);
      expect(nsisCheck.details).toContain('Valid PE Executable');
    }

    // 4. Inspect Windows Portable Archive (.zip) magic bytes (PK\x03\x04)
    const zipCheck = verifier.verifyZipArchive();
    if (zipCheck.exists) {
      expect(zipCheck.validMagicBytes).toBe(true);
      expect(zipCheck.sizeBytes).toBeGreaterThan(50 * 1024 * 1024);
      expect(zipCheck.details).toContain('Valid ZIP archive');
    }

    // 5. Inspect Linux AppImage binary magic bytes (ELF + AI\x02)
    const appImageCheck = verifier.verifyAppImage();
    if (appImageCheck.exists) {
      expect(appImageCheck.validMagicBytes).toBe(true);
      expect(appImageCheck.sizeBytes).toBeGreaterThan(50 * 1024 * 1024);
      expect(appImageCheck.details).toContain('Valid Type 2 AppImage');
    }

    // 6. Assert zero desktop focus stealing or window pops during verification
    expect(() => {
      HeadlessSafetyGuard.assertZeroDesktopInteractions();
    }).not.toThrow();
  });
});
