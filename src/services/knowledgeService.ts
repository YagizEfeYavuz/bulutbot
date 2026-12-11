export interface KnowledgeDocument {
  id: string;
  name: string;
  botId?: string;
  size: number;
  chunks: string[];
  createdAt: number;
}

const KNOWLEDGE_STORAGE_KEY = 'bulutbot_knowledge_docs';

export class KnowledgeService {
  static getDocuments(botId?: string): KnowledgeDocument[] {
    try {
      const raw = localStorage.getItem(KNOWLEDGE_STORAGE_KEY);
      const docs: KnowledgeDocument[] = raw ? JSON.parse(raw) : [];
      if (!botId) return docs;
      return docs.filter((d) => !d.botId || d.botId === botId);
    } catch {
      return [];
    }
  }

  static chunkText(text: string, chunkSize = 800, overlap = 100): string[] {
    const clean = text.replace(/\r\n/g, '\n').trim();
    if (!clean) return [];
    if (clean.length <= chunkSize) return [clean];

    const chunks: string[] = [];
    let start = 0;
    while (start < clean.length) {
      const end = Math.min(start + chunkSize, clean.length);
      chunks.push(clean.slice(start, end).trim());
      if (end >= clean.length) break;
      start = Math.max(start + chunkSize - overlap, start + 1);
    }
    return chunks.filter(Boolean);
  }

  static addDocument(name: string, content: string, botId?: string): KnowledgeDocument {
    const chunks = this.chunkText(content);
    const doc: KnowledgeDocument = {
      id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      botId,
      size: content.length,
      chunks,
      createdAt: Date.now()
    };
    const all = this.getDocuments();
    all.unshift(doc);
    localStorage.setItem(KNOWLEDGE_STORAGE_KEY, JSON.stringify(all));
    return doc;
  }

  static deleteDocument(id: string): void {
    const all = this.getDocuments().filter((d) => d.id !== id);
    localStorage.setItem(KNOWLEDGE_STORAGE_KEY, JSON.stringify(all));
  }

  /**
   * Kullanıcı sorgusuna göre en alakalı yerel belge parçalarını puanlayarak döndürür.
   */
  static retrieveRelevantContext(query: string, botId?: string, topK = 3): string {
    const docs = this.getDocuments(botId);
    if (docs.length === 0 || !query.trim()) return '';

    const tokens = query
      .toLowerCase()
      .split(/[^\p{L}\p{N}_]+/u)
      .filter((t) => t.length >= 2);

    if (tokens.length === 0) return '';

    const scored: { docName: string; chunk: string; score: number }[] = [];
    for (const doc of docs) {
      for (const chunk of doc.chunks) {
        const lower = chunk.toLowerCase();
        let score = 0;
        for (const tok of tokens) {
          if (lower.includes(tok)) {
            score += 1;
          }
        }
        if (score > 0) {
          scored.push({ docName: doc.name, chunk, score });
        }
      }
    }

    if (scored.length === 0) return '';
    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, topK);

    return (
      '\n\n[YEREL BİLGİ TABANI (RAG) KAYNAKLARI]\n' +
      top.map((item, idx) => `(${idx + 1}) [${item.docName}]:\n${item.chunk}`).join('\n---\n')
    );
  }
}
