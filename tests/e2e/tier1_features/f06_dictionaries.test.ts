import { describe, it, expect } from 'vitest';
import { tr } from '../../../src/i18n/locales/tr';
import { en } from '../../../src/i18n/locales/en';

function getLeafPaths(obj: Record<string, any>, prefix = ''): string[] {
  let paths: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      paths = paths.concat(getLeafPaths(v, fullPath));
    } else {
      paths.push(fullPath);
    }
  }
  return paths;
}

function getLeafValues(obj: Record<string, any>): string[] {
  let values: string[] = [];
  for (const v of Object.values(obj)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      values = values.concat(getLeafValues(v));
    } else if (typeof v === 'string') {
      values.push(v);
    }
  }
  return values;
}

describe('Feature 6 (Tier 1): TR & EN Translation Dictionaries', () => {
  it('TC-F06-01: Turkish dictionary exists and contains core application domains', () => {
    expect(tr).toBeDefined();
    expect(typeof tr).toBe('object');
    expect(tr.common).toBeDefined();
    expect(tr.sidebar).toBeDefined();
    expect(tr.chat).toBeDefined();
    expect(tr.settings).toBeDefined();
    expect(tr.bot).toBeDefined();
    expect(tr.mail).toBeDefined();
    expect(tr.shapes).toBeDefined();
    expect(tr.expressions).toBeDefined();
    expect(tr.colors).toBeDefined();
  });

  it('TC-F06-02: English dictionary exists and contains core application domains', () => {
    expect(en).toBeDefined();
    expect(typeof en).toBe('object');
    expect(en.common).toBeDefined();
    expect(en.sidebar).toBeDefined();
    expect(en.chat).toBeDefined();
    expect(en.settings).toBeDefined();
    expect(en.bot).toBeDefined();
    expect(en.mail).toBeDefined();
    expect(en.shapes).toBeDefined();
    expect(en.expressions).toBeDefined();
    expect(en.colors).toBeDefined();
  });

  it('TC-F06-03: Exact 100% key parity between TR and EN dictionaries', () => {
    const trPaths = new Set(getLeafPaths(tr));
    const enPaths = new Set(getLeafPaths(en));

    const missingInEn = [...trPaths].filter(p => !enPaths.has(p));
    const missingInTr = [...enPaths].filter(p => !trPaths.has(p));

    expect(missingInEn, `Keys present in TR but missing in EN: ${missingInEn.join(', ')}`).toEqual([]);
    expect(missingInTr, `Keys present in EN but missing in TR: ${missingInTr.join(', ')}`).toEqual([]);
  });

  it('TC-F06-04: All translation leaf values are non-empty strings', () => {
    const trValues = getLeafValues(tr);
    const enValues = getLeafValues(en);

    expect(trValues.length).toBeGreaterThanOrEqual(40);
    expect(enValues.length).toBeGreaterThanOrEqual(40);

    for (const val of trValues) {
      expect(typeof val).toBe('string');
      expect(val.trim().length).toBeGreaterThan(0);
    }

    for (const val of enValues) {
      expect(typeof val).toBe('string');
      expect(val.trim().length).toBeGreaterThan(0);
    }
  });

  it('TC-F06-05: Avatar shapes and expressions are fully covered in both dictionaries', () => {
    const expectedShapes = [
      'circle', 'pebble', 'squircle', 'capsule', 'triangle',
      'hexagon', 'cloud', 'droplet', 'star', 'diamond', 'shield', 'chip'
    ];
    const expectedExpressions = [
      'neutral', 'attentive', 'surprised', 'excited', 'happy', 'laughing',
      'angry', 'sad', 'scared', 'suspicious', 'confused', 'curious',
      'proud', 'shy', 'unimpressed', 'sleepy'
    ];

    for (const shape of expectedShapes) {
      expect((tr.shapes as any)[shape], `Missing TR shape: ${shape}`).toBeDefined();
      expect((en.shapes as any)[shape], `Missing EN shape: ${shape}`).toBeDefined();
    }

    for (const expr of expectedExpressions) {
      expect((tr.expressions as any)[expr], `Missing TR expression: ${expr}`).toBeDefined();
      expect((en.expressions as any)[expr], `Missing EN expression: ${expr}`).toBeDefined();
    }
  });
});
