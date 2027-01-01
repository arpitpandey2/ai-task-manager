import { AppError } from '../utils/errors.js';

// Remembers the outcome of each write request by its key.
// - Same key, same body: return the first result and do not run the work again.
// - Same key while the first is still running: wait for the first one.
// - Same key, different body: 409, because that is a client bug.
export function createIdempotencyStore({ ttlMs }) {
  const records = new Map();

  const removeExpired = () => {
    const now = Date.now();
    for (const [key, record] of records) if (record.expiresAt <= now) records.delete(key);
  };

  return {
    async run(key, body, work, { keep = () => true } = {}) {
      if (!key) return { result: await work(), replayed: false };
      removeExpired();

      const fingerprint = JSON.stringify(body);
      const existing = records.get(key);
      if (existing) {
        if (existing.fingerprint !== fingerprint) {
          throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'This request key was already used with different content.');
        }
        return { result: await existing.promise, replayed: true };
      }

      // The promise is stored before any waiting happens, so a second click that arrives
      // while the first is running finds it. This is what stops the race.
      const promise = Promise.resolve().then(work);
      records.set(key, { fingerprint, promise, expiresAt: Date.now() + ttlMs });
      try {
        const result = await promise;
        if (!keep(result)) records.delete(key);
        return { result, replayed: false };
      } catch (error) {
        records.delete(key); // nothing was written, so the client may retry with the same key
        throw error;
      }
    },
  };
}
