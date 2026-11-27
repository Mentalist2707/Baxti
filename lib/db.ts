import { neon } from "@neondatabase/serverless";

let _sql: ReturnType<typeof neon> | null = null;

/** Neon so'rovlari uchun tagged-template funksiya. */
export function sql<T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]> {
  if (!_sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL o'rnatilmagan");
    _sql = neon(url);
  }
  return _sql(strings, ...values) as unknown as Promise<T[]>;
}
