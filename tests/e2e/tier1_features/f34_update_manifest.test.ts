// @vitest-environment node
import { describe, it, expect, afterAll } from 'vitest';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
// @ts-expect-error saf JS betik
import { buildManifest, generateManifestFor } from '../../../scripts/generate-update-manifest.mjs';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml');
const version = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf-8')).version;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'manifest-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('Feature 34 (Tier 1): electron-updater manifest (latest.yml) generator', () => {
  it('TC-F34-01: writes a manifest electron-updater can parse, with the real size and sha512 of the installer', () => {
    const exe = path.join(dir, `BulutBot_Kurulum_${version}.exe`);
    const bytes = crypto.randomBytes(4096);
    fs.writeFileSync(exe, bytes);

    const out = generateManifestFor(exe);
    expect(path.basename(out)).toBe('latest.yml');

    const m = yaml.load(fs.readFileSync(out, 'utf-8'));
    const expectedSha = crypto.createHash('sha512').update(bytes).digest('base64');
    expect(m.version).toBe(version);
    expect(m.path).toBe(path.basename(exe));
    expect(m.sha512).toBe(expectedSha);
    expect(m.files).toEqual([{ url: path.basename(exe), sha512: expectedSha, size: 4096 }]);
    expect(Date.parse(m.releaseDate)).not.toBeNaN();
  });

  it('TC-F34-02: refuses an installer whose file name does not carry the package.json version', () => {
    const stale = path.join(dir, 'BulutBot_Kurulum_0.0.1.exe');
    fs.writeFileSync(stale, 'x');
    expect(() => generateManifestFor(stale)).toThrow(/sürümünü/);
  });

  it('TC-F34-03: buildManifest output is valid YAML with a fixed key layout', () => {
    const text = buildManifest({ version: '2.0.0', fileName: 'a.exe', sizeBytes: 1, sha512: 'abc=', releaseDate: '2026-01-01T00:00:00.000Z' });
    expect(yaml.load(text)).toEqual({
      version: '2.0.0',
      files: [{ url: 'a.exe', sha512: 'abc=', size: 1 }],
      path: 'a.exe',
      sha512: 'abc=',
      releaseDate: '2026-01-01T00:00:00.000Z'
    });
  });
});
