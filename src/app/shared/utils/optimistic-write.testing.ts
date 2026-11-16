/**
 * A promise the spec settles by hand — the repository reply still "on the wire" that the
 * two-clicks-one-round-trip specs (TICKET-NG-22) need to hold open while the second click lands.
 */
export const deferred = <T = number>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((settle, fail) => {
    resolve = settle;
    reject = fail;
  });
  return { promise, resolve, reject };
};
