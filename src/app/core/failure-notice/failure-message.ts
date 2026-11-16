import { isTransportFailure, SERVER_UNREACHABLE_MESSAGE } from '@/core/server-status';

const SAVE_FAILED = 'Could not save your change.';

/**
 * Whether a failure is the server refusing or breaking on a request, as opposed to a bug.
 *
 * `ApiClient` turns every 4xx/5xx into a plain `Error` carrying the server's message; a bug is a
 * `TypeError`, `RangeError` and so on — a subclass — so the exact class tells them apart.
 * shortcut: keyed on the class because `ApiClient` drops the HTTP status; ask `httpStatusOf`
 * instead once TICKET-NG-15 keeps it on the rejection.
 */
export const isServerAnswer = (error: unknown): error is Error =>
  error instanceof Error && error.constructor === Error && error.message !== '';

/**
 * The line a form shows when its save rejected (TICKET-NG-13): the outage sentence when nothing
 * answered, the server's own words when it refused, and a generic line for a bug — which is also
 * logged, since its stack is the only useful part and the user cannot act on it.
 */
export const saveFailureMessage = (error: unknown): string => {
  if (isTransportFailure(error)) return SERVER_UNREACHABLE_MESSAGE;
  if (isServerAnswer(error)) return error.message;
  console.error(error);
  return SAVE_FAILED;
};
