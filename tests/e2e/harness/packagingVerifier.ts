import fs from 'node:fs';
import path from 'node:path';

export interface ArtifactCheckResult {
  path: string;
  exists: boolean;
  sizeBytes: number;
  validMagicBytes: boolean;
  details: string;
}

const MISSING = (p: string, why = 'File does not exist'): ArtifactCheckResult => ({
  path: p, exists: false, sizeBytes: 0, validMagicBytes: false, details: why
});

function readHead(fullPath: string, bytes: number): Buffer {
  const fd = fs.openSync(fullPath, 'r');
  try {
    const buf = Buffer.alloc(bytes);
    fs.readSync(fd, buf, 0, bytes, 0);
    return buf;
  } finally {
    fs.closeSync(fd);
  }
}

export class PackagingVerifier {
  private projectRoot: string;

  constructor(projectRoot: string = process.cwd()) {
    this.projectRoot = projectRoot;
  }

  /** release/ içinde ada göre eşleşen EN YENİ dosyayı bulur (eski sürüm/ad kalıntılarına bakmaz). */
  public findLatest(pattern: RegExp, dir = 'release'): string | null {
    const abs = path.resolve(this.projectRoot, dir);
    if (!fs.existsSync(abs)) return null;
    const matches = fs
      .readdirSync(abs)
      .filter((f) => pattern.test(f) && fs.statSync(path.join(abs, f)).isFile())
      .map((f) => ({ f, mtime: fs.statSync(path.join(abs, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    return matches.length ? path.join(dir, matches[0].f) : null;
  }

  private resolveTarget(relativePath: string | undefined, pattern: RegExp): string {
    const rel = relativePath ?? this.findLatest(pattern) ?? path.join('release', '(no matching artifact)');
    return path.resolve(this.projectRoot, rel);
  }

  public verifyNsisInstaller(relativePath?: string): ArtifactCheckResult {
    const fullPath = this.resolveTarget(relativePath, /^BulutBot.*\.exe$/i);
    if (!fs.existsSync(fullPath)) return MISSING(fullPath);
    const stat = fs.statSync(fullPath);
    const header = readHead(fullPath, 2);
    const isPE = header[0] === 0x4d && header[1] === 0x5a; // 'MZ'
    const containsNullsoft = isPE && fs.readFileSync(fullPath).includes(Buffer.from('NullsoftInst'));
    return {
      path: fullPath,
      exists: true,
      sizeBytes: stat.size,
      validMagicBytes: isPE && containsNullsoft,
      details: isPE
        ? `Valid PE Executable, Nullsoft NSIS signature ${containsNullsoft ? 'FOUND' : 'NOT FOUND'}, size: ${(stat.size / 1024 / 1024).toFixed(1)}MB`
        : 'Invalid PE header'
    };
  }

  public verifyMsi(relativePath?: string): ArtifactCheckResult {
    const fullPath = this.resolveTarget(relativePath, /^BulutBot.*\.msi$/i);
    if (!fs.existsSync(fullPath)) return MISSING(fullPath);
    const stat = fs.statSync(fullPath);
    const h = readHead(fullPath, 8);
    // OLE2 / Compound File (MSI): D0 CF 11 E0 A1 B1 1A E1
    const isOle = h.equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
    return {
      path: fullPath, exists: true, sizeBytes: stat.size, validMagicBytes: isOle,
      details: isOle ? `Valid MSI (OLE2), size: ${(stat.size / 1024 / 1024).toFixed(1)}MB` : 'Invalid MSI header'
    };
  }

  public verifyZipArchive(relativePath?: string): ArtifactCheckResult {
    const fullPath = this.resolveTarget(relativePath, /^BulutBot.*\.zip$/i);
    if (!fs.existsSync(fullPath)) return MISSING(fullPath);
    const stat = fs.statSync(fullPath);
    const h = readHead(fullPath, 4);
    const isZip = h[0] === 0x50 && h[1] === 0x4b && h[2] === 0x03 && h[3] === 0x04;
    return {
      path: fullPath, exists: true, sizeBytes: stat.size, validMagicBytes: isZip,
      details: isZip ? `Valid ZIP archive, size: ${(stat.size / 1024 / 1024).toFixed(1)}MB` : 'Invalid ZIP header'
    };
  }

  public verifyAppImage(relativePath?: string): ArtifactCheckResult {
    const fullPath = this.resolveTarget(relativePath, /^BulutBot.*\.AppImage$/i);
    if (!fs.existsSync(fullPath)) return MISSING(fullPath);
    const stat = fs.statSync(fullPath);
    const h = readHead(fullPath, 12);
    const isElf = h[0] === 0x7f && h[1] === 0x45 && h[2] === 0x4c && h[3] === 0x46;
    const isAppImage = h[8] === 0x41 && h[9] === 0x49 && h[10] === 0x02; // AI\x02
    return {
      path: fullPath, exists: true, sizeBytes: stat.size, validMagicBytes: isElf && isAppImage,
      details: isElf && isAppImage
        ? `Valid Type 2 AppImage, size: ${(stat.size / 1024 / 1024).toFixed(1)}MB`
        : `ELF: ${isElf}, AppImage byte: ${isAppImage}`
    };
  }

  public verifyDebPackage(relativePath?: string): ArtifactCheckResult {
    const fullPath = this.resolveTarget(relativePath, /^bulutbot.*\.deb$/i);
    if (!fs.existsSync(fullPath)) return MISSING(fullPath, 'File does not exist (may be built on demand)');
    const stat = fs.statSync(fullPath);
    const isDeb = readHead(fullPath, 8).toString('ascii') === '!<arch>\n';
    return {
      path: fullPath, exists: true, sizeBytes: stat.size, validMagicBytes: isDeb,
      details: isDeb ? `Valid Debian ar archive, size: ${(stat.size / 1024 / 1024).toFixed(1)}MB` : 'Invalid ar/deb header'
    };
  }

  public verifyConfigs(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const builderPath = path.resolve(this.projectRoot, 'electron-builder.json');
    const nsiPath = path.resolve(this.projectRoot, 'installer.nsi');

    if (!fs.existsSync(builderPath)) {
      errors.push('electron-builder.json missing');
    } else {
      const cfg = JSON.parse(fs.readFileSync(builderPath, 'utf-8'));
      if (cfg.directories?.output !== 'release') errors.push(`Expected output directory 'release', got '${cfg.directories?.output}'`);
      if (!cfg.win?.target?.some((t: any) => t.target === 'nsis' || t === 'nsis')) errors.push('Missing nsis win target');
      if (!cfg.linux?.target?.some((t: any) => t.target === 'AppImage' || t === 'AppImage')) errors.push('Missing AppImage linux target');
      const files: string[] = cfg.files || [];
      if (!files.some((f) => f.startsWith('electron/'))) errors.push('electron/** is not packaged');
      if (!files.some((f) => f.startsWith('dist/'))) errors.push('dist/** is not packaged');
    }

    if (!fs.existsSync(nsiPath)) {
      errors.push('installer.nsi missing');
    } else {
      const nsiContent = fs.readFileSync(nsiPath, 'utf-8');
      if (!nsiContent.includes('Unicode true')) errors.push('installer.nsi must contain "Unicode true"');
      if (!nsiContent.includes('MUI_LANGUAGE "Turkish"')) errors.push('installer.nsi must include Turkish MUI_LANGUAGE');
    }

    return { valid: errors.length === 0, errors };
  }
}
