import { needsTranslation } from './protect';

type Options = {
  target: string;
  fetchBatch: (texts: string[], target: string) => Promise<string[]>;
  /** Translations already known for this target (bundled pack, saved cache). */
  initial?: Record<string, string>;
  persist?: (cache: Record<string, string>) => void;
  /** Runs on every fetched result, e.g. Uzbek Latin → Cyrillic. */
  postProcess?: (text: string) => string;
  windowMs?: number;
  maxBatch?: number;
  /** Clock, for tests. */
  now?: () => number;
};

const RETRY_MS = 30_000;

/**
 * Collects the strings the screen asks for, sends them in small batches, caches the answers
 * and tells subscribers. It never blocks: until a translation is there, callers show the original.
 */
export class TranslationEngine {
  private target: string;
  private cache: Map<string, string>;
  private queue = new Map<string, ((text: string) => void)[]>();
  private failedAt = new Map<string, number>();
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;
  private readonly opts: Options;

  constructor(opts: Options) {
    this.opts = opts;
    this.target = opts.target;
    this.cache = new Map(Object.entries(opts.initial ?? {}));
  }

  get currentTarget() {
    return this.target;
  }

  peek(text: string): string | undefined {
    if (!needsTranslation(text)) return text;
    return this.cache.get(text);
  }

  request(text: string): Promise<string> {
    const known = this.peek(text);
    if (known !== undefined) return Promise.resolve(known);
    const failed = this.failedAt.get(text);
    const now = this.opts.now?.() ?? Date.now();
    if (failed !== undefined && now - failed < RETRY_MS) return Promise.resolve(text);
    return new Promise((resolve) => {
      const waiters = this.queue.get(text);
      if (waiters) waiters.push(resolve);
      else this.queue.set(text, [resolve]);
      if (!this.timer) this.timer = setTimeout(() => this.flush(), this.opts.windowMs ?? 40);
    });
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  /** New language: forget the old cache; answers still on the way for the old one are dropped. */
  setTarget(target: string, initial?: Record<string, string>) {
    this.generation += 1;
    this.target = target;
    this.cache = new Map(Object.entries(initial ?? {}));
    this.failedAt.clear();
    this.notify();
  }

  private notify() {
    for (const listener of [...this.listeners]) listener();
  }

  private schedulePersist() {
    if (!this.opts.persist || this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.opts.persist?.(Object.fromEntries(this.cache));
    }, 0);
  }

  private flush() {
    this.timer = null;
    // A text may have become known while it waited (language switch with a bundled pack).
    const batch = [...this.queue.entries()].filter(([text, waiters]) => {
      const known = this.cache.get(text);
      if (known === undefined) return true;
      for (const resolve of waiters) resolve(known);
      return false;
    });
    this.queue.clear();
    const size = this.opts.maxBatch ?? 50;
    for (let start = 0; start < batch.length; start += size) {
      void this.send(batch.slice(start, start + size));
    }
  }

  private async send(chunk: [string, ((text: string) => void)[]][]) {
    const generation = this.generation;
    const target = this.target;
    const texts = chunk.map(([text]) => text);
    let results: string[] | null = null;
    try {
      results = await this.opts.fetchBatch(texts, target);
    } catch {
      const now = this.opts.now?.() ?? Date.now();
      if (generation === this.generation) for (const text of texts) this.failedAt.set(text, now);
    }
    const current = generation === this.generation;
    chunk.forEach(([text, waiters], i) => {
      const raw = results?.[i];
      if (!current || typeof raw !== 'string') {
        for (const resolve of waiters) resolve(text);
        return;
      }
      const value = this.opts.postProcess ? this.opts.postProcess(raw) : raw;
      this.cache.set(text, value);
      for (const resolve of waiters) resolve(value);
    });
    if (current && results) {
      this.notify();
      this.schedulePersist();
    }
  }
}
