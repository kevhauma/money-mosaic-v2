import { HttpErrorResponse } from '@angular/common/http';
import { ErrorHandler, provideBrowserGlobalErrorListeners } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { ApiError, SERVER_UNREACHABLE_MESSAGE, ServerUnreachableError } from '@/core/server-status';
import { AppErrorHandler } from './app-error-handler';
import { saveFailureMessage } from './failure-message';
import { FailureNoticeService } from './failure-notice.service';

/** A 4xx/5xx after `ApiClient`: an `ApiError` carrying the server's own words and its status. */
const refusal = (): Error => new ApiError('Target amount must be positive', 400);

describe('AppErrorHandler: a rejected write nobody awaited (TICKET-NG-13)', () => {
  let handler: AppErrorHandler;
  let notice: FailureNoticeService;
  let log: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    handler = TestBed.runInInjectionContext(() => new AppErrorHandler());
    notice = TestBed.inject(FailureNoticeService);
    log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => log.mockRestore());

  it("shows the server's message, and does not log an answer the user was shown", () => {
    handler.handleError(refusal());

    expect(notice.message()).toBe('Target amount must be positive');
    expect(log).not.toHaveBeenCalled();
  });

  it('adds no message beside the outage banner when nothing answered — either shape of status 0', () => {
    handler.handleError(new ServerUnreachableError());
    handler.handleError(new HttpErrorResponse({ status: 0, url: '/api/goals' }));

    expect(notice.message()).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });

  it('logs a bug with its stack and shows nothing', () => {
    const bug = new TypeError("Cannot read properties of undefined (reading 'id')");

    handler.handleError(bug);

    expect(notice.message()).toBeNull();
    expect(log).toHaveBeenCalledWith('ERROR', bug);
  });

  it('keeps the latest message until it is dismissed', () => {
    handler.handleError(new ApiError('First', 400));
    handler.handleError(new ApiError('Second', 500));
    expect(notice.message()).toBe('Second');

    notice.dismiss();
    expect(notice.message()).toBeNull();
  });
});

describe('AppErrorHandler: wired to unhandled rejections (TICKET-NG-13)', () => {
  it('receives a `void`-ed write that rejected, through the global listeners', () => {
    TestBed.configureTestingModule({
      rethrowApplicationErrors: false,
      providers: [
        provideBrowserGlobalErrorListeners(),
        { provide: ErrorHandler, useClass: AppErrorHandler },
      ],
    });
    const notice = TestBed.inject(FailureNoticeService);

    // What the browser fires for `void store.setX()` once its promise rejects with no handler.
    window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: refusal() }));

    expect(notice.message()).toBe('Target amount must be positive');
  });
});

describe('saveFailureMessage: what a dialog shows when its save rejected (TICKET-NG-13)', () => {
  it("quotes the server's message", () => {
    expect(saveFailureMessage(refusal())).toBe('Target amount must be positive');
  });

  it('says the server is unreachable when nothing answered', () => {
    expect(saveFailureMessage(new ServerUnreachableError())).toBe(SERVER_UNREACHABLE_MESSAGE);
  });

  it('shows a generic line for a bug, and logs the bug', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const bug = new RangeError('Invalid time value');

    expect(saveFailureMessage(bug)).toBe('Could not save your change.');
    expect(log).toHaveBeenCalledWith(bug);
    log.mockRestore();
  });
});
