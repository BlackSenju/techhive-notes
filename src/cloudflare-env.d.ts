// ── Cloudflare Workers type declarations ──
// Minimal D1/R2 type stubs to avoid pulling in full @cloudflare/workers-types
// globally (which conflicts with DOM Request.json() returning unknown).

// D1 types
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
  exec(query: string): Promise<D1ExecResult>;
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = unknown>(colName?: string): Promise<T | null>;
  run(): Promise<D1Result>;
  all<T = unknown>(): Promise<D1Results<T>>;
}

interface D1Result<T = unknown> {
  results?: T[];
  success: boolean;
  error?: string;
  meta: {
    duration: number;
    last_row_id: number;
    changes: number;
    served_by: string;
    internal_stats: unknown;
  };
}

interface D1Results<T = unknown> {
  results: T[];
  success: boolean;
  meta: D1Result['meta'];
}

interface D1ExecResult {
  count: number;
  duration: number;
}

// R2 types
interface R2Bucket {
  put(key: string, value: ArrayBuffer | ReadableStream | string | Blob, options?: R2PutOptions): Promise<R2Object>;
  get(key: string): Promise<R2ObjectBody | null>;
  delete(key: string | string[]): Promise<void>;
  list(options?: R2ListOptions): Promise<R2Objects>;
}

interface R2PutOptions {
  httpMetadata?: { contentType?: string; contentDisposition?: string };
  customMetadata?: Record<string, string>;
}

interface R2Object {
  key: string;
  size: number;
  etag: string;
  httpEtag: string;
  uploaded: Date;
  httpMetadata?: { contentType?: string };
  customMetadata?: Record<string, string>;
}

interface R2ObjectBody extends R2Object {
  body: ReadableStream;
  bodyUsed: boolean;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
  json<T>(): Promise<T>;
  blob(): Promise<Blob>;
}

interface R2ListOptions {
  prefix?: string;
  limit?: number;
  cursor?: string;
}

interface R2Objects {
  objects: R2Object[];
  truncated: boolean;
  cursor?: string;
}

// Execution context
interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

// Fetcher (for ASSETS binding)
interface Fetcher {
  fetch(input: RequestInfo, init?: RequestInit): Promise<Response>;
}

// Cloudflare env
interface CloudflareEnv {
  DB: D1Database;
  STORAGE: R2Bucket;
  OPENAI_API_KEY: string;
  JWT_SECRET: string;
  YOUTUBE_API_KEY?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  ASSETS: Fetcher;
}

// Augment @opennextjs/cloudflare
declare module '@opennextjs/cloudflare' {
  export function getCloudflareContext(): { env: CloudflareEnv; ctx: ExecutionContext };
  export function initOpenNextCloudflareForDev(): void;
  export function defineCloudflareConfig(config: Record<string, unknown>): Record<string, unknown>;
}
