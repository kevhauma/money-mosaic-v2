import { HttpErrorResponse } from '@angular/common/http';
import { vi } from 'vitest';
import {
  ApiError,
  httpStatusOf,
  isTransportFailure,
  reportIfUnexpected,
  SERVER_UNREACHABLE_MESSAGE,
  ServerUnreachableError,
} from './transport-failure';

describe('isTransportFailure: an outage is not an answer (TICKET-SRV-06)', () => {
  it('recognises a connection that never opened, whichever tier reports it', () => {
    expect(isTransportFailure(new HttpErrorResponse({ status: 0 }))).toBe(true);
    expect(isTransportFailure(new ServerUnreachableError())).toBe(true);
  });

  it('treats every real status as an answer, including the ones that look catastrophic', () => {
    for (const status of [400, 401, 403, 404, 409, 500, 503]) {
      expect(isTransportFailure(new HttpErrorResponse({ status }))).toBe(false);
    }
  });

  it('is false for anything that is not an HTTP failure at all', () => {
    expect(isTransportFailure(new Error('boom'))).toBe(false);
    expect(isTransportFailure(undefined)).toBe(false);
    expect(isTransportFailure('0')).toBe(false);
  });

  it('carries a sentence a user can read, not the status-0 noise HttpClient produces', () => {
    expect(new ServerUnreachableError().message).toBe(SERVER_UNREACHABLE_MESSAGE);
  });
});

describe('ApiError keeps the status of an answered request (TICKET-NG-15)', () => {
  it('is an answer with its status, not an outage', () => {
    const answer = new ApiError('Name is required', 400, 'validation');

    expect(httpStatusOf(answer)).toBe(400);
    expect(answer.code).toBe('validation');
    expect(isTransportFailure(answer)).toBe(false);
  });

  it('gives no status for anything that is not an HTTP failure', () => {
    expect(httpStatusOf(new Error('boom'))).toBeUndefined();
    expect(httpStatusOf(new ServerUnreachableError())).toBeUndefined();
  });
});

describe('reportIfUnexpected: only bugs reach the console (TICKET-NG-15)', () => {
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => log.mockRestore());

  it('stays silent for a server answer of any status, and for an outage', () => {
    reportIfUnexpected(new ApiError('Internal server error', 500));
    reportIfUnexpected(new ApiError('Name is required', 400));
    reportIfUnexpected(new HttpErrorResponse({ status: 404 }));
    reportIfUnexpected(new ServerUnreachableError());

    expect(log).not.toHaveBeenCalled();
  });

  it('logs a bug', () => {
    const bug = new TypeError("Cannot read properties of undefined (reading 'id')");

    reportIfUnexpected(bug);

    expect(log).toHaveBeenCalledWith(bug);
  });
});
