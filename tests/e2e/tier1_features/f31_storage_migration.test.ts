import { describe, it, expect, beforeEach } from 'vitest';
import { migrateLegacyStorage } from '../../../src/services/storageMigration';

describe('Feature 31 (Tier 1): legacy farebot_* -> bulutbot_* storage migration', () => {
  beforeEach(() => localStorage.clear());

  it('TC-F31-01: moves every legacy key to the new prefix and removes the old one', () => {
    localStorage.setItem('farebot_bots', '[{"id":"b1"}]');
    localStorage.setItem('farebot_username', 'Yağız');
    localStorage.setItem('unrelated_key', 'keep');

    const moved = migrateLegacyStorage();
    expect(moved.sort()).toEqual(['farebot_bots', 'farebot_username']);
    expect(localStorage.getItem('bulutbot_bots')).toBe('[{"id":"b1"}]');
    expect(localStorage.getItem('bulutbot_username')).toBe('Yağız');
    expect(localStorage.getItem('farebot_bots')).toBeNull();
    expect(localStorage.getItem('unrelated_key')).toBe('keep');
  });

  it('TC-F31-02: never overwrites data that already exists under the new key', () => {
    localStorage.setItem('farebot_theme_mode', 'light');
    localStorage.setItem('bulutbot_theme_mode', 'dark');

    expect(migrateLegacyStorage()).toEqual([]);
    expect(localStorage.getItem('bulutbot_theme_mode')).toBe('dark');
    expect(localStorage.getItem('farebot_theme_mode')).toBeNull();
  });

  it('TC-F31-03: is idempotent', () => {
    localStorage.setItem('farebot_language', 'en');
    migrateLegacyStorage();
    expect(migrateLegacyStorage()).toEqual([]);
    expect(localStorage.getItem('bulutbot_language')).toBe('en');
  });
});
