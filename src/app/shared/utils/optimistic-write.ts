/**
 * A store setter for a whole-list setting that never loses a quick second click (TICKET-NG-22).
 *
 * The list toggles (hidden dashboard rows, exclusion pickers, income categories, forecast scope)
 * each build the next list from the store and send all of it. Patching only after the reply let a
 * second click within one round trip start from the same old list, and its write dropped the
 * first. So the returned setter:
 *
 * - **applies the value at once**, so the next click builds on it;
 * - **sends writes one after another**, so the server receives them in click order — parallel
 *   requests can land out of order;
 * - **rolls back on a rejection** to the last value the server confirmed, and drops writes queued
 *   behind the failed one (they were built on it) — the rejection itself still reaches the caller,
 *   and from there the shared failure notice (TICKET-NG-13).
 */
export const optimisticWrite = <T>(
  read: () => T,
  apply: (value: T) => void,
  persist: (value: T) => Promise<unknown>,
): ((value: T) => Promise<void>) => {
  let confirmed: T;
  let pending = 0;
  let failures = 0;
  let queue: Promise<unknown> = Promise.resolve();

  return (value) => {
    // Idle means the store matches the server (hydration included), so that is the rollback target.
    if (pending++ === 0) confirmed = read();
    const failuresAtStart = failures;
    apply(value);

    const write = queue
      .then(async () => {
        if (failures !== failuresAtStart) return;
        try {
          await persist(value);
          confirmed = value;
          // The last reply re-applies, so a hydration that landed mid-flight can't leave stale state.
          if (pending === 1) apply(value);
        } catch (error) {
          failures++;
          apply(confirmed);
          throw error;
        }
      })
      .finally(() => pending--);
    queue = write.catch(() => undefined);
    return write;
  };
};
