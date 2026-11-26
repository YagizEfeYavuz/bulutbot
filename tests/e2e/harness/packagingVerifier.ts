import fs from 'node:fs';
import path from 'node:path';

export interface ArtifactCheckResult {
  path: string;
  exists: boolean;
  sizeBytes: number;
  validMagicBytes: boolean;
  details: string;
}

export class PackagingVerifier {
  private projectRoot: string;

  constructor(projectRoot: string = process.cwd()) {
    this.projectRoot = projectRoot;
  }

  public verifyNsisInstaller(relativePath = 'release/FareBot_Kurulum_1.0.0.exe'): ArtifactCheckResult {
    const fullPath = path.resolve(this.projectRoot, relativePath);
    if (!fs.existsSync(fullPath)) {
      return { path: fullPath, exists: false, sizeBytes: 0, validMagicBytes: false, details: 'File does not exist' };
    }
    const stat = fs.statSync(fullPath);
    const fd = fs.openSync(fullPath, 'r');
    const header = Buffer.alloc(1024);
    fs.readSync(fd, header, 0, 1024, 0);
    fs.closeSync(fd);

    const isPE = header[0] === 0x4D && header[1] === 0x5A; // 'MZ'
    const containsNullsoft = header.includes(Buffer.from('NullsoftInst')) || fs.readFileSync(fullPath).includes(Buffer.from('NullsoftInst'));

    return {
      path: fullPath,
      exists: true,
      sizeBytes: stat.size,
      validMagicBytes: isPE && containsNullsoft,
      details: isPE ? `Valid PE Executable, Nullsoft NSIS signature ${containsNullsoft ? 'FOUND' : 'NOT FOUND'}, size: ${(stat.size / 1024 / 1024).toFixed(1)}MB` : 'Invalid PE header'
    };
  }

  public verifyZipArchive(relativePath = 'release/FareBot-1.0.0-win.zip'): ArtifactCheckResult {
    const fullPath = path.resolve(this.projectRoot, relativePath);
    if (!fs.existsSync(fullPath)) {
      return { path: fullPath, exists: false, sizeBytes: 0, validMagicBytes: false, details: 'File does not exist' };
    }
    const stat = fs.statSync(fullPath);
    const fd = fs.openSync(fullPath, 'r');
    const header = Buffer.alloc(4);
    fs.readSync(fd, header, 0, 4, 0);
    fs.closeSync(fd);

    const isZip = header[0] === 0x50 && header[1] === 0x4B && header[2] === 0x03 && header[3] === 0x04;

    return {
      path: fullPath,
      exists: true,
      sizeBytes: stat.size,
      validMagicBytes: isZip,
      details: isZip ? `Valid ZIP archive, size: ${(stat.size / 1024 / 1024).toFixed(1)}MB` : 'Invalid ZIP header'
    };
  }

  public verifyAppImage(relativePath = 'release/FareBot-1.0.0.AppImage'): ArtifactCheckResult {
    const fullPath = path.resolve(this.projectRoot, relativePath);
    if (!fs.existsSync(fullPath)) {
      return { path: fullPath, exists: false, sizeBytes: 0, validMagicBytes: false, details: 'File does not exist' };
    }
    const stat = fs.statSync(fullPath);
    const fd = fs.openSync(fullPath, 'r');
    const header = Buffer.alloc(12);
    fs.readSync(fd, header, 0, 12, 0);
    fs.closeSync(fd);

    const isElf = header[0] === 0x7F && header[1] === 0x45 && header[2] === 0x4C && header[3] === 0x46; // \x7fELF
    const isAppImage = header[8] === 0x41 && header[9] === 0x49 && header[10] === 0x02; // AI\x02

    return {
      path: fullPath,
      exists: true,
      sizeBytes: stat.size,
      validMagicBytes: isElf && isAppImage,
      details: isElf && isAppImage ? `Valid Type 2 AppImage, size: ${(stat.size / 1024 / 1024).toFixed(1)}MB` : `ELF: ${isElf}, AppImage byte: ${isAppImage}`
    };
  }

  public verifyDebPackage(relativePath = 'release/farebot_1.0.0_amd64.deb'): ArtifactCheckResult {
    const fullPath = path.resolve(this.projectRoot, relativePath);
    if (!fs.existsSync(fullPath)) {
      return { path: fullPath, exists: false, sizeBytes: 0, validMagicBytes: false, details: 'File does not exist (may be built on demand)' };
    }
    const stat = fs.statSync(fullPath);
    const fd = fs.openSync(fullPath, 'r');
    const header = Buffer.alloc(8);
    fs.readSync(fd, header, 0, 8, 0);
    fs.closeSync(fd);

    const isDeb = header.toString('ascii') === '!<arch>\n';

    return {
      path: fullPath,
      exists: true,
      sizeBytes: stat.size,
      validMagicBytes: isDeb,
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
