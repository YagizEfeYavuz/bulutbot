/**
 * Safe JSON parser helper preventing unhandled crashes on corrupted localStorage data.
 */
export function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return (parsed === null || parsed === undefined) ? fallback : (parsed as T);
  } catch (error) {
    console.error('Failed to parse localStorage data:', error);
    return fallback;
  }
}
