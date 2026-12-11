// Komut Güvenlik Koruması (tripwire).
//
// Bu bir sandbox DEĞİLDİR: `python -c "..."` gibi dolaylı yollarla aşılabilir. Amacı, bir LLM'in
// yanlışlıkla ürettiği açıkça yıkıcı komutları (sistemi/ev dizinini silmek, diski biçimlendirmek,
// uzaktan betik çalıştırmak, makineyi kapatmak) durdurmaktır. Asıl güvenlik katmanı, varsayılan
// "kullanıcı onayı gerekli" modudur. Tek kaynak burasıdır; ana süreç yürütmeden önce çağırır.

const SYSTEM_DIRS = new Set([
  'etc', 'boot', 'bin', 'sbin', 'lib', 'lib32', 'lib64', 'usr', 'var', 'opt', 'root', 'sys', 'proc',
  'dev', 'srv', 'mnt', 'media', 'run', 'snap', 'home', 'users', 'system', 'library', 'applications'
]);
// Bu dizinlerin altındaki tek tek dosyalar bile silinmemeli
const CRITICAL_FILE_DIRS = new Set(['etc', 'boot', 'bin', 'sbin', 'lib', 'lib32', 'lib64', 'usr', 'sys', 'proc', 'dev', 'root']);

const WRAPPERS = new Set(['sudo', 'doas', 'env', 'nohup', 'time', 'nice', 'ionice', 'command', 'exec', 'builtin', 'stdbuf', 'timeout']);
const WRAPPER_FLAGS_WITH_VALUE = new Set(['-u', '-g', '-C', '-h', '-p', '-U', '-n', '-s', '-k']);
const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'csh', 'tcsh', 'pwsh', 'powershell', 'powershell.exe', 'cmd', 'cmd.exe', 'iex', 'invoke-expression']);
const DISK_TOOLS = new Set(['wipefs', 'fdisk', 'sfdisk', 'cfdisk', 'parted', 'gdisk', 'sgdisk', 'mkswap', 'mke2fs', 'diskpart', 'diskpart.exe', 'format-volume', 'clear-disk', 'initialize-disk']);
const POWER_COMMANDS = new Set(['shutdown', 'reboot', 'poweroff', 'halt', 'telinit', 'stop-computer', 'restart-computer']);

function block(rule, cmd) {
  return {
    safe: false,
    rule,
    reason: `Güvenlik İhlali: Komut sistem güvenliğini riske atacak zararlı bir işlem içeriyor (${cmd}) [${rule}].`
  };
}

function stripQuotes(token) {
  return token.replace(/^["'`]+|["'`]+$/g, '');
}

function tokenize(segment) {
  const out = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(segment))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

const MASK = { ';': '\u0001', '&': '\u0002', '|': '\u0003', '\n': '\u0004' };
const UNMASK = { '\u0001': ';', '\u0002': '&', '\u0003': '|', '\u0004': '\n' };

/** Tırnak içindeki ayırıcıları (; & | satır sonu) bölmeyi engellemek için maskeler. */
function maskQuotedOperators(text) {
  let quote = null;
  let out = '';
  for (const ch of text) {
    if (quote) {
      if (ch === quote) quote = null;
      out += MASK[ch] || ch;
    } else {
      if (ch === '"' || ch === "'") quote = ch;
      out += ch;
    }
  }
  return out;
}

function unmask(text) {
  return text.replace(/[\u0001-\u0004]/g, (c) => UNMASK[c]);
}

/** Zincirleri (; && || | & satır sonu) ve $(...) / `...` içeriklerini ayrı segmentlere böler. */
function splitSegments(cmd) {
  const segments = [];
  const nested = /\$\(([^()]*)\)|`([^`]*)`/g;
  let m;
  while ((m = nested.exec(cmd))) {
    segments.push(...splitSegments(m[1] ?? m[2] ?? ''));
  }
  const flat = maskQuotedOperators(cmd.replace(nested, ' '));
  // Boru ile bağlanan parçaları ayrıca işaretle: [segment, boruDanGeldi]
  const parts = flat.split(/(\|\||&&|;|\n|\||&)/);
  let piped = false;
  for (const part of parts) {
    if (part === '|') {
      piped = true;
      continue;
    }
    if (/^(\|\||&&|;|\n|&)$/.test(part)) {
      piped = false;
      continue;
    }
    if (part.trim()) segments.push({ text: unmask(part.trim()), piped });
    piped = false;
  }
  return segments.map((s) => (typeof s === 'string' ? { text: s, piped: false } : s));
}

/** Sarmalayıcıları (sudo, env, VAR=x ...) atıp gerçek komutu ve argümanlarını döndürür. */
function resolveCommand(tokens) {
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok)) {
      i++;
      continue;
    }
    const lower = stripQuotes(tok).toLowerCase();
    if (WRAPPERS.has(lower)) {
      i++;
      while (i < tokens.length && tokens[i].startsWith('-')) {
        const flag = tokens[i];
        i++;
        if ((lower === 'sudo' || lower === 'doas') && WRAPPER_FLAGS_WITH_VALUE.has(flag)) i++;
      }
      if (lower === 'timeout' && /^\d/.test(tokens[i] || '')) i++;
      continue;
    }
    break;
  }
  const name = (tokens[i] || '').toLowerCase().replace(/^.*[\\/]/, '');
  return { name, args: tokens.slice(i + 1).map(stripQuotes) };
}

function normalizePath(p) {
  let v = p.trim().replace(/\\/g, '/');
  v = v.replace(/\/+$/g, '').replace(/\/(\*|\.)$/g, '');
  v = v.replace(/\/+$/g, '');
  return v === '' && p.trim().startsWith('/') ? '/' : v;
}

/** Silme/yetki değişikliği için "çok geniş" bir hedef mi? */
function isBroadTarget(raw) {
  const p = normalizePath(raw);
  if (!p) return false;
  if (p === '/' || p === '*' || p === '.' || p === '..' || p === '~') return true;
  if (/^\.\.(\/\.\.)+$/.test(p)) return true;
  if (/^(\$HOME|\$\{HOME\}|%USERPROFILE%|\$env:USERPROFILE|\$env:HOMEPATH)$/i.test(p)) return true;
  if (/^(~|\$HOME|\$\{HOME\}|%USERPROFILE%)\/[^/]+$/i.test(p)) return true; // ~/Documents, ~/.ssh
  if (/^(~|\$HOME|\$\{HOME\})\/\*$/.test(raw.trim())) return true;

  // Windows sürücü kökü ve sistem klasörleri
  const win = p.match(/^([a-zA-Z]):(\/.*)?$/);
  if (win) {
    const rest = (win[2] || '').replace(/^\/+/, '').toLowerCase();
    if (rest === '') return true;
    const parts = rest.split('/');
    if (['windows', 'program files', 'program files (x86)', 'programdata', 'system32'].includes(parts[0])) return true;
    if (parts[0] === 'users' && parts.length <= 2) return true;
    return false;
  }
  if (/^%(systemroot|windir|programfiles)%/i.test(p)) return true;

  if (p.startsWith('/')) {
    const parts = p.split('/').filter(Boolean);
    if (parts.length === 0) return true;
    if (SYSTEM_DIRS.has(parts[0].toLowerCase())) {
      // /home/kullanici, /usr/lib gibi en fazla 2 seviye derinlik
      return parts.length <= 2;
    }
  }
  return false;
}

function isCriticalSystemFile(raw) {
  const p = normalizePath(raw);
  if (!p.startsWith('/')) return false;
  const parts = p.split('/').filter(Boolean);
  return parts.length > 0 && CRITICAL_FILE_DIRS.has(parts[0].toLowerCase());
}

function checkSegment(cmd, { text, piped }) {
  const tokens = tokenize(text);
  if (tokens.length === 0) return null;
  const { name, args } = resolveCommand(tokens);
  if (!name) return null;

  const flags = args.filter((a) => a.startsWith('-'));
  const targets = args.filter((a) => !a.startsWith('-'));
  const hasFlag = (re) => flags.some((f) => re.test(f));

  if (piped && SHELLS.has(name)) {
    return block('boru ile kabuğa komut aktarma', cmd);
  }

  if (name === 'rm' || name === 'rmdir' || name === 'del' || name === 'erase' || name === 'rd' || name === 'remove-item' || name === 'ri') {
    if (hasFlag(/^--no-preserve-root$/i)) return block('rm --no-preserve-root', cmd);
    const recursive =
      hasFlag(/^-[a-zA-Z]*r/i) || hasFlag(/^--recursive$/i) || hasFlag(/^\/s$/i) || hasFlag(/^-recurse$/i) || name === 'rd';
    const winFlags = args.some((a) => /^\/[sq]$/i.test(a));
    const dangerousTarget = targets.some((t) => isBroadTarget(t));
    if ((recursive || winFlags) && dangerousTarget) return block('geniş kapsamlı silme', cmd);
    if (targets.some((t) => isCriticalSystemFile(t))) return block('sistem dosyası silme', cmd);
    return null;
  }

  if (name === 'chmod' || name === 'chown' || name === 'chgrp' || name === 'icacls' || name === 'takeown') {
    const recursive = hasFlag(/^-[a-zA-Z]*r/i) || hasFlag(/^--recursive$/i) || hasFlag(/^\/t$/i) || args.some((a) => /^\/t$/i.test(a));
    if (recursive && targets.some((t) => isBroadTarget(t))) return block('geniş kapsamlı yetki değişikliği', cmd);
    return null;
  }

  if (name.startsWith('mkfs') || name === 'mke2fs' || DISK_TOOLS.has(name)) return block('disk biçimlendirme/bölümleme', cmd);
  if (name === 'format' && targets.some((t) => /^[a-zA-Z]:$/.test(t))) return block('disk biçimlendirme', cmd);
  if (name === 'cryptsetup' && args.some((a) => /luksformat|erase|luksremovekey/i.test(a))) return block('disk şifreleme sıfırlama', cmd);
  if (name === 'cipher' && args.some((a) => /^\/w/i.test(a))) return block('disk silme', cmd);
  if (name === 'dd' && args.some((a) => /^of=\/dev\//.test(a))) return block('ham diske yazma', cmd);
  if (name === 'shred' && targets.some((t) => t.startsWith('/dev/'))) return block('ham diske yazma', cmd);

  if (POWER_COMMANDS.has(name)) return block('sistemi kapatma/yeniden başlatma', cmd);
  if (name === 'init' && targets.some((t) => t === '0' || t === '6')) return block('sistemi kapatma/yeniden başlatma', cmd);
  if (name === 'systemctl' && targets.some((t) => /^(poweroff|reboot|halt|kexec)$/.test(t))) return block('sistemi kapatma/yeniden başlatma', cmd);

  if (name === 'reg' && targets.some((t) => /^delete$/i.test(t)) && args.some((a) => /^hk(lm|cr|u)/i.test(a))) {
    return block('kayıt defteri silme', cmd);
  }
  if (name === 'bcdedit') return block('önyükleme yapılandırması değiştirme', cmd);

  return null;
}

function checkCommandSecurity(cmd) {
  if (!cmd || typeof cmd !== 'string' || !cmd.trim()) {
    return { safe: false, rule: 'boş komut', reason: 'Geçersiz veya boş komut.' };
  }
  const normalized = cmd.trim();

  // Tüm satırı ilgilendiren kalıplar
  if (/:\(\)\s*\{\s*:\s*\|\s*:\s*&\s*\}\s*;\s*:/.test(normalized)) return block('fork bomb', normalized);
  if (/>\s*\/dev\/(sd[a-z]|nvme\d+n\d+|hd[a-z]|vd[a-z]|mmcblk\d+)/.test(normalized)) return block('ham diske yönlendirme', normalized);
  if (/>>?\s*\/(etc|boot|bin|sbin|usr|lib|lib64)\//.test(normalized)) return block('sistem dosyası üzerine yazma', normalized);
  if (/\b(curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod|base64)\b[^\n]*\|\s*(sudo\s+)?\S*(sh|bash|zsh|dash|ksh|fish|pwsh|powershell|iex)\b/i.test(normalized)) {
    return block('uzaktan betik çalıştırma', normalized);
  }
  if (/\b(iex|invoke-expression)\b[^\n]*\b(downloadstring|invoke-webrequest|iwr|irm|curl|wget)\b/i.test(normalized)) {
    return block('uzaktan betik çalıştırma', normalized);
  }

  for (const segment of splitSegments(normalized)) {
    const hit = checkSegment(normalized, segment);
    if (hit) return hit;
  }
  return { safe: true };
}

module.exports = { checkCommandSecurity, isBroadTarget, splitSegments, resolveCommand };
