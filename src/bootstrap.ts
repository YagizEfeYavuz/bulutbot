// main.tsx içinde İLK import edilir: uygulama durumu okunmadan önce eski anahtarlar taşınır.
import { migrateLegacyStorage } from './services/storageMigration';

try {
  migrateLegacyStorage();
} catch (err) {
  console.error('Eski veri anahtarları taşınamadı:', err);
}
