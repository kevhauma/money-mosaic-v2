import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import {
  AccountsRepository,
  CategoriesRepository,
  DEFAULT_TRANSFER_SETTINGS,
  TransactionsRepository,
  TransferSettingsRepository,
  TransfersRepository,
  type Account,
  type RejectedTransferPair,
  type Transaction,
  type Transfer,
  type TransferSettings,
} from '@/core/data-access';
import {
  AccountsStore,
  TransactionsStore,
  TransfersStore,
  TransferSettingsStore,
} from '@/core/state';

import { TransferReviewComponent } from './transfer-review.component';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

describe('TransferReviewComponent', () => {
  let component: TransferReviewComponent;
  let fixture: ComponentFixture<TransferReviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransferReviewComponent],
      providers: [...provideFakeApi(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(TransferReviewComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

const account = (overrides: Partial<Account> = {}): Account => ({
  id: 1,
  name: 'Checking',
  type: 'checking',
  currency: 'EUR',
  openingBalance: 0,
  openingBalanceDate: '2026-01-01',
  color: '#3366ff',
  icon: 'wallet',
  archived: false,
  ...overrides,
});

const transaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 1,
  accountId: 1,
  bookingDate: '2026-07-01',
  amount: -500,
  currency: 'EUR',
  rawDescription: 'Transfer',
  fingerprint: 'fp-1',
  createdAt: '2026-07-01T00:00:00.000Z',
  ...overrides,
});

const transfer = (overrides: Partial<Transfer> = {}): Transfer => ({
  id: 1,
  fromTransactionId: 1,
  toTransactionId: 2,
  method: 'auto-iban',
  confidence: 'high',
  linkedAt: '2026-07-01T00:00:00.000Z',
  ...overrides,
});

/**
 * TICKET-TRF-06 — "Review possible transfers" carried no count, so nothing on the page said whether
 * step three of import → categorise → review → read was done, pending or empty. The trigger states
 * its own status now, and it has to be true while the panel is *collapsed*, which is what forced the
 * `reviewExpanded` gate off the match scan (re-deciding CR-2.2).
 */
describe('TransferReviewComponent: the review trigger states its status (TICKET-TRF-06)', () => {
  const render = async (options: {
    transactions?: Transaction[];
    transfers?: Transfer[];
    rejectedPairs?: RejectedTransferPair[];
    accounts?: Account[];
  }): Promise<{ fixture: ComponentFixture<TransferReviewComponent>; element: HTMLElement }> => {
    await TestBed.configureTestingModule({
      imports: [TransferReviewComponent],
      providers: [
        ...provideFakeApi(),
        provideRouter([]),
        {
          provide: TransactionsRepository,
          useValue: { getAll: vi.fn().mockResolvedValue(options.transactions ?? []) },
        },
        {
          provide: TransfersRepository,
          useValue: {
            getAll: vi.fn().mockResolvedValue(options.transfers ?? []),
            getRejectedPairs: vi.fn().mockResolvedValue(options.rejectedPairs ?? []),
          },
        },
        {
          provide: AccountsRepository,
          useValue: {
            getAll: vi.fn().mockResolvedValue(options.accounts ?? [account()]),
            update: vi.fn().mockResolvedValue(1),
          },
        },
        { provide: CategoriesRepository, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
      ],
    }).compileComponents();

    await TestBed.inject(TransactionsStore).hydrate({ force: true });
    await TestBed.inject(TransfersStore).hydrate({ force: true });
    await TestBed.inject(AccountsStore).hydrate({ force: true });

    const fixture = TestBed.createComponent(TransferReviewComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  };

  /** A pair the matcher cannot resolve on its own: same amount and date, two candidate destinations. */
  const ambiguousSet: Transaction[] = [
    transaction({ id: 1, accountId: 1, amount: -500 }),
    transaction({ id: 2, accountId: 2, amount: 500 }),
    transaction({ id: 3, accountId: 3, amount: 500 }),
  ];

  const accounts = [
    account({ id: 1, name: 'Checking' }),
    account({ id: 2, name: 'Savings', type: 'savings' }),
    account({ id: 3, name: 'Buffer', type: 'savings' }),
  ];

  it('counts the pending pairs without the panel having to be expanded', async () => {
    const { fixture, element } = await render({ transactions: ambiguousSet, accounts });
    const internals = fixture.componentInstance as unknown as {
      reviewExpanded: () => boolean;
      pendingCount: () => number;
    };

    // The gate this replaced returned [] while collapsed, so the count could only ever be zero
    // until the user opened the very panel the count exists to draw them to.
    expect(internals.reviewExpanded()).toBe(false);
    expect(internals.pendingCount()).toBeGreaterThan(0);
    expect(element.textContent).toContain('need');
  });

  it('does not list a pair the user unlinked, but still lists its legs with other counterparts (TICKET-TRF-07)', async () => {
    const { fixture } = await render({
      transactions: [...ambiguousSet, transaction({ id: 4, accountId: 2, amount: 500 })],
      rejectedPairs: [{ id: 1, fromTransactionId: 1, toTransactionId: 2 }],
      accounts,
    });
    const internals = fixture.componentInstance as unknown as {
      ambiguousCandidates: () => { from: Transaction; to: Transaction }[];
    };

    expect(internals.ambiguousCandidates().map(({ from, to }) => [from.id, to.id])).toEqual([
      [1, 3],
      [1, 4],
    ]);
  });

  it('reads as resolved, not merely empty, when pairs are linked and none are pending', async () => {
    const { fixture, element } = await render({
      transactions: [
        transaction({ id: 1, accountId: 1, transferId: 1 }),
        transaction({ id: 2, accountId: 2, amount: 500, transferId: 1 }),
      ],
      transfers: [transfer()],
      accounts,
    });
    const internals = fixture.componentInstance as unknown as { pendingCount: () => number };

    expect(internals.pendingCount()).toBe(0);
    expect(element.textContent).toContain('1 pair linked, none to review.');
  });

  it('says nothing at all until the stores have hydrated', async () => {
    // An un-hydrated store looks exactly like "no transfers exist", and claiming that mid-load is
    // the same class of lie the three states above exist to avoid.
    await TestBed.configureTestingModule({
      imports: [TransferReviewComponent],
      providers: [
        ...provideFakeApi(),
        provideRouter([]),
        { provide: TransactionsRepository, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
        {
          provide: TransfersRepository,
          useValue: {
            getAll: vi.fn().mockResolvedValue([]),
            getRejectedPairs: vi.fn().mockResolvedValue([]),
          },
        },
        {
          provide: AccountsRepository,
          useValue: { getAll: vi.fn().mockResolvedValue([]), update: vi.fn().mockResolvedValue(1) },
        },
        { provide: CategoriesRepository, useValue: { getAll: vi.fn().mockResolvedValue([]) } },
      ],
    }).compileComponents();

    // Deliberately not hydrated — no `hydrate({ force: true })` before the first render.
    const fixture = TestBed.createComponent(TransferReviewComponent);
    fixture.detectChanges();
    const internals = fixture.componentInstance as unknown as { reviewStatus: () => string };

    expect(TestBed.inject(AccountsStore).dataReady()).toBe(false);
    expect(internals.reviewStatus()).toBe('');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('No transfers found');
  });

  it('distinguishes "nothing to review yet" from a finished review', async () => {
    const { element } = await render({ transactions: [], transfers: [], accounts });

    // An app with no linked pairs and no candidates has not finished reviewing — it has nothing to
    // review yet, and saying "none to review" there would claim a step was done that never ran.
    expect(element.textContent).toContain('No transfers found yet.');
    expect(element.textContent).not.toContain('none to review');
  });
});

/**
 * TICKET-TRF-08 — the settings form was filled once at construction, from a store that may still
 * hold `DEFAULT_TRANSFER_SETTINGS` while its load is in flight, and Save wrote those defaults back.
 */
describe('TransferReviewComponent: the settings form follows the store (TICKET-TRF-08)', () => {
  type Internals = {
    settingsForm: FormGroup<{
      matchWindowDays: FormControl<number>;
      autoLinkMediumConfidence: FormControl<boolean>;
    }>;
    saveSettings: () => Promise<void>;
  };

  const render = async () => {
    let resolveLoad!: (settings: TransferSettings) => void;
    let rejectLoad!: (error: Error) => void;
    const repository = {
      get: vi.fn(
        () =>
          new Promise<TransferSettings>((resolve, reject) => {
            resolveLoad = resolve;
            rejectLoad = reject;
          }),
      ),
      update: vi.fn().mockResolvedValue(1),
    };

    await TestBed.configureTestingModule({
      imports: [TransferReviewComponent],
      providers: [
        ...provideFakeApi(),
        provideRouter([]),
        { provide: TransferSettingsRepository, useValue: repository },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TransferReviewComponent);
    fixture.detectChanges();
    const internals = fixture.componentInstance as unknown as Internals;
    const saveButton = (): HTMLButtonElement =>
      (fixture.nativeElement as HTMLElement).querySelector('button[type="submit"]')!;
    const settle = async (): Promise<void> => {
      await fixture.whenStable();
      fixture.detectChanges();
    };

    return {
      repository,
      internals,
      saveButton,
      settle,
      resolveLoad: (settings: Partial<TransferSettings>) =>
        resolveLoad({ ...DEFAULT_TRANSFER_SETTINGS, ...settings }),
      rejectLoad: () => rejectLoad(new Error('Server unreachable')),
    };
  };

  it('re-fills the form when the store hydrates after construction', async () => {
    const { internals, resolveLoad, settle } = await render();
    expect(internals.settingsForm.getRawValue().matchWindowDays).toBe(
      DEFAULT_TRANSFER_SETTINGS.matchWindowDays,
    );

    resolveLoad({ matchWindowDays: 7, autoLinkMediumConfidence: false });
    await settle();

    expect(internals.settingsForm.getRawValue()).toEqual({
      matchWindowDays: 7,
      autoLinkMediumConfidence: false,
    });
  });

  it('keeps the stored match window when only the checkbox is toggled and saved', async () => {
    const { internals, repository, resolveLoad, settle } = await render();
    resolveLoad({ matchWindowDays: 7, autoLinkMediumConfidence: true });
    await settle();

    const toggle = internals.settingsForm.controls.autoLinkMediumConfidence;
    toggle.setValue(false);
    toggle.markAsDirty();
    await internals.saveSettings();

    expect(repository.update).toHaveBeenCalledWith({
      matchWindowDays: 7,
      autoLinkMediumConfidence: false,
    });
  });

  it('disables Save while the settings are loading, and never writes', async () => {
    const { internals, repository, saveButton } = await render();

    expect(TestBed.inject(TransferSettingsStore).loading()).toBe(true);
    expect(saveButton().disabled).toBe(true);
    await internals.saveSettings();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('keeps Save disabled after a failed load, so the defaults are never written', async () => {
    const { internals, repository, saveButton, rejectLoad, settle } = await render();
    rejectLoad();
    await settle();

    expect(TestBed.inject(TransferSettingsStore).error()).not.toBeNull();
    expect(saveButton().disabled).toBe(true);
    await internals.saveSettings();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('enables Save once the settings have loaded', async () => {
    const { saveButton, resolveLoad, settle } = await render();
    resolveLoad({ matchWindowDays: 7 });
    await settle();

    expect(saveButton().disabled).toBe(false);
  });

  it('does not overwrite an edit the user made before the load landed', async () => {
    const { internals, resolveLoad, settle } = await render();
    const window = internals.settingsForm.controls.matchWindowDays;
    window.setValue(10);
    window.markAsDirty();

    resolveLoad({ matchWindowDays: 7 });
    await settle();

    expect(window.value).toBe(10);
  });
});
