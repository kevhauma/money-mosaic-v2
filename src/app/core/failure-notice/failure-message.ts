import { httpStatusOf, isTransportFailure, SERVER_UNREACHABLE_MESSAGE } from '@/core/server-status';

const SAVE_FAILED = 'Could not save your change.';

/**
 * Whether a failure is the server refusing or breaking on a request, as opposed to a bug.
 *
 * `ApiClient` rejects every 4xx/5xx with an `ApiError` carrying the server's message and its status
 * (TICKET-NG-15), so the status tells an answer from a bug. Status 0 never gets here as an `Error`
 * with a status: `ApiClient` turns it into `ServerUnreachableError`, which carries none.
 */
export const isServerAnswer = (error: unknown): error is Error =>
  error instanceof Error && httpStatusOf(error) !== undefined && error.message !== '';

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
