export type Query = (text: string, params?: unknown[]) => Promise<{ rows: any[] }>; // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Backup {
  takenAt: string;
  tables: Record<string, Record<string, unknown>[]>;
}
export declare const tables: string[];
export declare function dump(query: Query): Promise<Backup>;
export declare function load(query: Query, data: Backup): Promise<Record<string, number>>;
