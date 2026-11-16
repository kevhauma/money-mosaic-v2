import { ErrorHandler, inject, Injectable } from '@angular/core';
import { isTransportFailure } from '@/core/server-status';
import { isServerAnswer } from './failure-message';
import { FailureNoticeService } from './failure-notice.service';

/**
 * Where a rejected fire-and-forget write ends up (TICKET-NG-13).
 *
 * `provideBrowserGlobalErrorListeners()` forwards every unhandled promise rejection here, so the
 * ~70 `void store.write()` call sites need no `catch` of their own. Three outcomes:
 *
 * - nothing answered: dropped, because the shell's server-unreachable banner already says so and
 *   a second message beside it would say nothing new;
 * - the server answered with a refusal or a 500: its message is shown via `FailureNoticeService`;
 * - anything else is a bug, and goes to Angular's default handler, which logs it with its stack.
 */
@Injectable()
export class AppErrorHandler extends ErrorHandler {
  private readonly notice = inject(FailureNoticeService);

  override handleError(error: unknown): void {
    if (isTransportFailure(error)) return;
    if (isServerAnswer(error)) {
      this.notice.show(error.message);
      return;
    }
    super.handleError(error);
  }
}
