export class MemoryStorage implements Storage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  public clear(): void {
    this.store.clear();
  }

  public getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }

  public key(index: number): string | null {
    return Array.from(this.store.keys())[index] || null;
  }

  public removeItem(key: string): void {
    this.store.delete(key);
  }

  public setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }

  public seed(data: Record<string, any>): void {
    for (const [k, v] of Object.entries(data)) {
      this.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    }
  }

  public corrupt(key: string, corruptValue: string = '{ invalid: json ]'): void {
    this.setItem(key, corruptValue);
  }

  public dump(): Record<string, string> {
    return Object.fromEntries(this.store.entries());
  }

  public parseItem<T>(key: string): T | null {
    const raw = this.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
}

export const mockStorage = new MemoryStorage();
