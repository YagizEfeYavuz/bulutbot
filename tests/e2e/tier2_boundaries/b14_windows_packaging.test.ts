import { describe, it, expect } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import { PackagingVerifier } from '../harness/packagingVerifier';

describe('Feature 14 (Tier 2): Windows Packaging Boundary Cases', () => {
  const verifier = new PackagingVerifier();

  it('TC-B14-01: Verifier returns exists: false gracefully for non-existent executable path', () => {
    const res = verifier.verifyNsisInstaller('release/non_existent_file_123.exe');
    expect(res.exists).toBe(false);
    expect(res.validMagicBytes).toBe(false);
    expect(res.sizeBytes).toBe(0);
  });

  it('TC-B14-02: Verifier returns exists: false gracefully for non-existent zip archive', () => {
    const res = verifier.verifyZipArchive('release/non_existent_archive_123.zip');
    expect(res.exists).toBe(false);
    expect(res.validMagicBytes).toBe(false);
  });

  it('TC-B14-03: Magic byte validator rejects non-PE files as invalid Windows installers', () => {
    // Check against package.json (which is a plain text JSON, not PE)
    const res = verifier.verifyNsisInstaller('package.json');
    expect(res.exists).toBe(true);
    expect(res.validMagicBytes).toBe(false);
    expect(res.details).toContain('Invalid PE');
  });

  it('TC-B14-04: Magic byte validator rejects non-ZIP files as invalid zip archives', () => {
    const res = verifier.verifyZipArchive('package.json');
    expect(res.exists).toBe(true);
    expect(res.validMagicBytes).toBe(false);
    expect(res.details).toContain('Invalid ZIP');
  });

  it('TC-B14-05: electron-builder.json handles configuration without throws', () => {
    const builderPath = path.resolve(process.cwd(), 'electron-builder.json');
    expect(fs.existsSync(builderPath)).toBe(true);

    const cfg = JSON.parse(fs.readFileSync(builderPath, 'utf-8'));
    expect(typeof cfg.appId).toBe('string');
  });
});
