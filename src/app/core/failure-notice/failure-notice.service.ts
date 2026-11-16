import { Injectable, signal } from '@angular/core';

/**
 * The message for a write nobody was waiting on (TICKET-NG-13).
 *
 * A dialog awaits its own save and shows the failure inline, but most writes are `void`-ed — a
 * toggle, an archive button, a drag — so their rejection has no caller to land on. `AppErrorHandler`
 * puts the server's words here instead, and the app shell shows them until dismissed. One message,
 * not a queue: the latest failure is the one the user just caused.
 */
@Injectable({ providedIn: 'root' })
export class FailureNoticeService {
  private readonly current = signal<string | null>(null);

  readonly message = this.current.asReadonly();

  show(message: string): void {
    this.current.set(message);
  }

  dismiss(): void {
    this.current.set(null);
  }
}
