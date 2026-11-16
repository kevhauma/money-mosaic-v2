import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { vi } from 'vitest';
import { linkControlToSetting } from './link-control-to-setting';

/** Stands in for a store signal plus its setter, so the test can drive both directions. */
@Component({ template: '' })
class HostComponent {
  readonly control = new FormControl('initial', { nonNullable: true });
  readonly stored = signal('initial');
  readonly writes: string[] = [];

  constructor() {
    linkControlToSetting(
      this.control,
      () => this.stored(),
      (value) => {
        this.writes.push(value);
        this.stored.set(value);
      },
    );
  }
}

/**
 * A text input bound with a debounce, whose setter behaves like the real stores: it persists
 * first (a promise the test resolves by hand) and only then patches the setting.
 */
@Component({ template: '' })
class SlowTextHostComponent {
  readonly control = new FormControl('', { nonNullable: true });
  readonly stored = signal('');
  readonly writes: { value: string; resolve: () => void }[] = [];

  constructor() {
    linkControlToSetting(
      this.control,
      () => this.stored(),
      (value) =>
        new Promise<void>((resolve) => this.writes.push({ value, resolve })).then(() =>
          this.stored.set(value),
        ),
      { debounceMs: 300 },
    );
  }
}

describe('linkControlToSetting', () => {
  let fixture: ComponentFixture<HostComponent>;

  const host = (): HostComponent => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  it('pushes a user edit through to the setting', () => {
    const component = host();

    component.control.setValue('typed');

    expect(component.writes).toEqual(['typed']);
    expect(component.stored()).toBe('typed');
  });

  it('pulls a setting changed elsewhere back into the control', () => {
    const component = host();

    component.stored.set('from elsewhere');
    fixture.detectChanges();

    expect(component.control.value).toBe('from elsewhere');
  });

  it('does not echo the pulled value back to the setting (no write loop)', () => {
    const component = host();

    component.stored.set('from elsewhere');
    fixture.detectChanges();

    expect(component.writes).toEqual([]);
  });

  it('leaves the control untouched when the setting already matches', () => {
    const component = host();
    const setValue = vi.spyOn(component.control, 'setValue');

    component.stored.set('initial');
    fixture.detectChanges();

    expect(setValue).not.toHaveBeenCalled();
  });

  it('stops writing once the owning component is destroyed', () => {
    const component = host();

    fixture.destroy();
    component.control.setValue('after destroy');

    expect(component.writes).toEqual([]);
  });

  describe('with a debounced text input and a slow setter (TICKET-NG-12)', () => {
    let slowFixture: ComponentFixture<SlowTextHostComponent>;

    const slowHost = (): SlowTextHostComponent => {
      slowFixture = TestBed.createComponent(SlowTextHostComponent);
      slowFixture.detectChanges();
      return slowFixture.componentInstance;
    };

    /** Lets settled promises run their callbacks, then lets the pull-back effect react. */
    const settle = async (): Promise<void> => {
      await vi.advanceTimersByTimeAsync(0);
      slowFixture.detectChanges();
    };

    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('keeps "kr" in the field when the reply for "k" lands after "kr" was typed', async () => {
      const component = slowHost();

      component.control.setValue('k');
      await vi.advanceTimersByTimeAsync(300);
      component.control.setValue('kr');
      await vi.advanceTimersByTimeAsync(300);
      component.writes[0].resolve();
      await settle();

      expect(component.stored()).toBe('k');
      expect(component.control.value).toBe('kr');

      component.writes[1].resolve();
      await settle();

      expect(component.stored()).toBe('kr');
      expect(component.control.value).toBe('kr');
    });

    it('sends one write with "kr" when "kr" is typed quickly', async () => {
      const component = slowHost();

      component.control.setValue('k');
      await vi.advanceTimersByTimeAsync(100);
      component.control.setValue('kr');
      await vi.advanceTimersByTimeAsync(300);

      expect(component.writes.map(({ value }) => value)).toEqual(['kr']);
    });

    it('lands a store change in an idle field without echoing a write', async () => {
      const component = slowHost();

      component.stored.set('hydrated');
      await settle();

      expect(component.control.value).toBe('hydrated');
      expect(component.writes).toEqual([]);
    });

    it('flushes a pending debounced save when the component is destroyed', () => {
      const component = slowHost();

      component.control.setValue('kr');
      slowFixture.destroy();

      expect(component.writes.map(({ value }) => value)).toEqual(['kr']);
    });
  });

  it('writes a select change at once when no debounce is given', () => {
    const component = host();

    component.control.setValue('option-b');

    expect(component.writes).toEqual(['option-b']);
  });
});
