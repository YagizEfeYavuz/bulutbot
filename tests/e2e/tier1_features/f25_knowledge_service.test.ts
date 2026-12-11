import { describe, it, expect, beforeEach } from 'vitest';
import { KnowledgeService } from '../../../src/services/knowledgeService';

describe('Feature 25 (Tier 1): KnowledgeService (Local RAG)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('TC-F25-01: chunkText splits long text with overlap', () => {
    const text = 'A'.repeat(1000) + ' ' + 'B'.repeat(1000);
    const chunks = KnowledgeService.chunkText(text, 800, 100);
    expect(chunks.length).toBeGreaterThan(2);
  });

  it('TC-F25-02: addDocument, getDocuments, and deleteDocument manage storage cleanly', () => {
    const doc = KnowledgeService.addDocument('mimari.md', 'BulutBot Electron ve React kullanır.');
    expect(KnowledgeService.getDocuments()).toHaveLength(1);
    expect(doc.chunks.length).toBe(1);

    KnowledgeService.deleteDocument(doc.id);
    expect(KnowledgeService.getDocuments()).toHaveLength(0);
  });

  it('TC-F25-03: retrieveRelevantContext returns matching chunks for query', () => {
    KnowledgeService.addDocument('rehber.md', 'PostgreSQL veritabanı bağlantı portu 5432 olarak ayarlanmalıdır.');
    KnowledgeService.addDocument('renkler.txt', 'Tema renkleri mavi ve siyahtır.');

    const ctx = KnowledgeService.retrieveRelevantContext('PostgreSQL portu kaçtır?');
    expect(ctx).toContain('rehber.md');
    expect(ctx).toContain('5432');
    expect(ctx).not.toContain('renkler.txt');
  });
});
