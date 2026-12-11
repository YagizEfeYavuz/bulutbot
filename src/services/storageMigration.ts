/**
 * Eski sürümlerde localStorage anahtarları "farebot_" önekiyle saklanıyordu.
 * Uygulama açılırken mevcut kullanıcı verisini "bulutbot_" anahtarlarına taşır.
 * Yeni anahtar zaten varsa dokunmaz (veri kaybını önlemek için üzerine yazmaz); eski anahtarı siler.
 */
const LEGACY_PREFIX = 'farebot_';
const CURRENT_PREFIX = 'bulutbot_';

export function migrateLegacyStorage(storage: Storage = localStorage): string[] {
  const migrated: string[] = [];
  const legacyKeys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && key.startsWith(LEGACY_PREFIX)) legacyKeys.push(key);
  }

  for (const oldKey of legacyKeys) {
    const newKey = CURRENT_PREFIX + oldKey.slice(LEGACY_PREFIX.length);
    const value = storage.getItem(oldKey);
    if (value !== null && storage.getItem(newKey) === null) {
      storage.setItem(newKey, value);
      migrated.push(oldKey);
    }
    storage.removeItem(oldKey);
  }
  return migrated;
}
