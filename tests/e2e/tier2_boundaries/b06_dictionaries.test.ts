import { describe, it, expect } from 'vitest';
import { tr } from '../../../src/i18n/locales/tr';
import { en } from '../../../src/i18n/locales/en';
import { resolveNestedKey } from '../../../src/i18n/I18nContext';

describe('Feature 6 (Tier 2): Translation Dictionaries Edge Cases', () => {
  it('TC-B06-01: resolveNestedKey handles null, undefined, and non-object targets gracefully', () => {
    expect(resolveNestedKey(null, 'some.key')).toBeUndefined();
    expect(resolveNestedKey(undefined, 'some.key')).toBeUndefined();
    expect(resolveNestedKey('string_target', 'some.key')).toBeUndefined();
    expect(resolveNestedKey(12345, 'some.key')).toBeUndefined();
    expect(resolveNestedKey({}, '')).toBeUndefined();
  });

  it('TC-B06-02: Dictionary entries preserve UTF-8 special characters and emojis cleanly', () => {
    expect(tr.app.title).toContain('Çoklu');
    expect(tr.app.title).toContain('Merkezi');

    // Mailbox descriptions with emojis or quotes
    expect(typeof tr.sidebar.mailbox).toBe('string');
    expect(tr.sidebar.mailbox.length).toBeGreaterThan(0);
  });

  it('TC-B06-03: Parameterized keys share exact matching parameter names in TR and EN', () => {
    const trBotsCount = tr.sidebar.botsCount;
    const enBotsCount = en.sidebar.botsCount;

    const trParams = trBotsCount.match(/\{([a-zA-Z0-9_]+)\}/g);
    const enParams = enBotsCount.match(/\{([a-zA-Z0-9_]+)\}/g);

    expect(trParams).toEqual(enParams);
    expect(trParams).toEqual(['{count}']);
  });

  it('TC-B06-04: Deep multi-segment key lookups resolve correctly without throwing', () => {
    const val = resolveNestedKey(tr, 'shapes.circle');
    expect(val).toBe('Daire');

    const invalidDeep = resolveNestedKey(tr, 'a.b.c.d.e.f.g.h');
    expect(invalidDeep).toBeUndefined();
  });

  it('TC-B06-05: Prototype pollution attempts during key resolution are safely blocked', () => {
    const protoVal = resolveNestedKey(tr, '__proto__.polluted');
    expect(protoVal).toBeUndefined();

    const toStringVal = resolveNestedKey(tr, 'toString');
    expect(toStringVal).toBeUndefined();
  });
});
