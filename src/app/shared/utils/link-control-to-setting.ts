import { effect, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormControl } from '@angular/forms';
import { debounceTime, identity, tap } from 'rxjs';

/**
 * Two-way binds a reactive form control to a signal-backed setting (TICKET-SET-07, CR4-5).
 *
 * Every Settings section needs the same dance, and getting it wrong loops: the control pushes user
 * edits to the store, while an `effect` pulls the store back into the control — the pull writes
 * with `emitEvent: false` and only when the value actually differs, so hydration (which resolves
 * *after* the control's initial value is read) and any other tab/reload land in the control
 * without echoing straight back to `write`.
 *
 * The pull holds off while the control is busy — a debounced save still waiting, or a save whose
 * promise hasn't settled — because the store only patches after each reply, so mid-typing it holds
 * an older value than the field and would overwrite what is being typed (TICKET-NG-12). Pass
 * `debounceMs` for text inputs so a burst of keystrokes sends one write; a pending debounce is
 * flushed when the component is destroyed, so navigating away mid-typing still saves.
 *
 * Must be called from an injection context (a component field initialiser or constructor); the
 * subscription is torn down with that injector.
 */
export const linkControlToSetting = <T>(
  control: FormControl<T>,
  read: () => T,
  write: (value: T) => Promise<void> | void,
  /** Wait this long after the last change before saving (text inputs); 0 (default) saves at once. */
  { debounceMs = 0 }: { debounceMs?: number } = {},
): void => {
  const waiting = signal(false);
  const inFlight = signal(0);

  control.valueChanges
    .pipe(
      takeUntilDestroyed(), // before the debounce, so completing on destroy flushes a pending save
      tap(() => waiting.set(true)),
      debounceMs > 0 ? debounceTime(debounceMs) : identity,
    )
    .subscribe((value) => {
      waiting.set(false);
      inFlight.update((count) => count + 1);
      void Promise.resolve(write(value)).finally(() => inFlight.update((count) => count - 1));
    });

  effect(() => {
    const value = read();
    if (waiting() || inFlight() > 0) return;
    if (control.value !== value) {
      control.setValue(value, { emitEvent: false });
    }
  });
};
