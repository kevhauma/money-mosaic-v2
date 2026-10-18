import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import type { MappingProfile } from '@/core/data-access';
import { CsvImportService } from '@/core/import';
import { MappingProfilesStore } from '../../mapping-profiles.store';
import { ImportMapStepComponent } from './import-map-step.component';
import type { ColumnFieldKey, MapperSummaryRow } from '../../column-mapping';
import type { MapperStepId, MapperStepTrackerItem } from '../../mapper-steps';
import type { AmountMode } from '../column-map-amount-field/column-map-amount-field.component';
import type { ReadingStatementVm } from '../../reading-statements';

/** Protected surface we reach into for guided-flow assertions (TICKET-IMP-09). */
type Internals = {
  activeStepId: () => MapperStepId;
  amountMode: () => AmountMode;
  stepperItems: () => MapperStepTrackerItem[];
  summaryRows: () => MapperSummaryRow[];
  resolvedSamples: () => Partial<Record<ColumnFieldKey, string>>;
  duplicateWarnings: () => Partial<Record<ColumnFieldKey, string>>;
  invalidFieldLabels: () => string[];
  controlFor: (key: ColumnFieldKey) => { value: string; invalid: boolean; touched: boolean };
  openStep: (id: MapperStepId) => void;
  advanceFrom: (id: MapperStepId) => void;
  setAmountMode: (mode: AmountMode) => void;
  form: {
    patchValue: (value: Record<string, unknown>) => void;
  };
};

/** Reads the test file's own text, the way `CsvImportService.readSample` would for a UTF-8 file. */
const readSample = vi.fn(async (file: File) => ({ text: await file.text(), utf8Valid: true }));

const csvFile = (): File =>
  new File(['Date;Desc;Amount\n14/07/2026;Coffee;-3.50'], 'a.csv', { type: 'text/csv' });

const SAVED_SPLIT_PROFILE: MappingProfile = {
  id: 1,
  name: 'Saved split mapping',
  bankPreset: 'test-bank',
  delimiter: ';',
  decimalSeparator: ',',
  dateFormat: 'DD/MM/YYYY',
  encoding: 'utf-8',
  headerRows: 1,
  signConvention: 'as-is',
  columns: { date: 'Date', description: 'Desc', debit: 'Debit', credit: 'Credit' },
};

describe('ImportMapStepComponent: horizontal mapper stepper (TICKET-IMP-09)', () => {
  let fixture: ComponentFixture<ImportMapStepComponent>;

  const detectHeaders = vi.fn().mockResolvedValue([]);
  const previewRawRows = vi.fn().mockResolvedValue([
    ['Date', 'Desc', 'Amount'],
    ['14/07/2026', 'Coffee', '-3.50'],
  ]);
  const detectTemplateForFile = vi.fn().mockResolvedValue(undefined);
  const findForBankAndAccount = vi.fn().mockReturnValue(undefined);

  const setup = async (): Promise<void> => {
    vi.clearAllMocks();
    detectHeaders.mockResolvedValue([]);
    previewRawRows.mockResolvedValue([
      ['Date', 'Desc', 'Amount'],
      ['14/07/2026', 'Coffee', '-3.50'],
    ]);
    detectTemplateForFile.mockResolvedValue(undefined);
    findForBankAndAccount.mockReturnValue(undefined);

    await TestBed.configureTestingModule({
      imports: [ImportMapStepComponent],
      providers: [
        { provide: CsvImportService, useValue: { detectHeaders, previewRawRows, readSample } },
        {
          provide: MappingProfilesStore,
          useValue: { detectTemplateForFile, findForBankAndAccount },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ImportMapStepComponent);
    fixture.componentRef.setInput('file', csvFile());
    fixture.componentRef.setInput('accountId', 1);
    await fixture.whenStable();
  };

  const internals = (): Internals => fixture.componentInstance as unknown as Internals;

  it('starts the guided flow with the date step active', async () => {
    await setup();
    expect(internals().activeStepId()).toBe('date');
  });

  it('jumps straight to the summary step when a saved mapping profile matches', async () => {
    vi.clearAllMocks();
    detectHeaders.mockResolvedValue(['Date', 'Desc', 'Debit', 'Credit']);
    previewRawRows.mockResolvedValue([
      ['Date', 'Desc', 'Debit', 'Credit'],
      ['14/07/2026', 'Coffee', '3.50', ''],
    ]);
    detectTemplateForFile.mockResolvedValue(SAVED_SPLIT_PROFILE);
    findForBankAndAccount.mockReturnValue(SAVED_SPLIT_PROFILE);

    await TestBed.configureTestingModule({
      imports: [ImportMapStepComponent],
      providers: [
        { provide: CsvImportService, useValue: { detectHeaders, previewRawRows, readSample } },
        {
          provide: MappingProfilesStore,
          useValue: { detectTemplateForFile, findForBankAndAccount },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ImportMapStepComponent);
    fixture.componentRef.setInput('file', csvFile());
    fixture.componentRef.setInput('accountId', 1);
    await fixture.whenStable();

    expect(internals().activeStepId()).toBe('summary');
  });

  it('advanceFrom moves to the next step once the current one is valid', async () => {
    await setup();
    internals().form.patchValue({ date: 'Date' });
    await fixture.whenStable();

    internals().advanceFrom('date');

    expect(internals().activeStepId()).toBe('description');
  });

  it('advanceFrom is a no-op on a required field left empty', async () => {
    await setup();

    internals().advanceFrom('date');

    expect(internals().activeStepId()).toBe('date');
  });

  it('walks the full 7-step order, skipping every optional step left empty, ending at summary', async () => {
    await setup();
    internals().form.patchValue({ date: 'Date', description: 'Desc' });
    await fixture.whenStable();

    internals().advanceFrom('date');
    expect(internals().activeStepId()).toBe('description');

    internals().advanceFrom('description');
    expect(internals().activeStepId()).toBe('amount'); // merges amount/debit/credit into one step

    internals().advanceFrom('amount'); // optional, left empty
    expect(internals().activeStepId()).toBe('counterparty'); // merges name+IBAN into one step

    internals().advanceFrom('counterparty');
    expect(internals().activeStepId()).toBe('ownIban');

    internals().advanceFrom('ownIban');
    expect(internals().activeStepId()).toBe('balance');

    internals().advanceFrom('balance');
    expect(internals().activeStepId()).toBe('summary'); // new terminus, never null
  });

  describe('step tracker click-to-jump', () => {
    it('jumps back to a done step and preserves other steps’ values', async () => {
      await setup();
      internals().form.patchValue({ date: 'Date', description: 'Desc' });
      await fixture.whenStable();
      internals().advanceFrom('date');
      internals().advanceFrom('description'); // now on 'amount', 'date'/'description' are done

      internals().openStep('date');
      await fixture.whenStable();

      expect(internals().activeStepId()).toBe('date');
      expect(internals().controlFor('date').value).toBe('Date');
      expect(internals().controlFor('description').value).toBe('Desc');
    });

    it('jumps ahead to an upcoming step', async () => {
      await setup();

      internals().openStep('balance'); // still on 'date', nothing mapped yet

      expect(internals().activeStepId()).toBe('balance');
    });

    it('marks the field left behind touched when jumping ahead past it', async () => {
      await setup();

      internals().openStep('balance'); // 'date' (required) left empty

      expect(internals().controlFor('date').touched).toBe(true);
      expect(internals().controlFor('date').invalid).toBe(true);
    });

    it('marks the step the user leaves invalid-and-touched when jumping back', async () => {
      await setup();
      internals().form.patchValue({ date: 'Date' });
      await fixture.whenStable();
      internals().advanceFrom('date'); // now on 'description' (required), left empty

      internals().openStep('date'); // jump back to the earlier, done step

      expect(internals().controlFor('description').touched).toBe(true);
      expect(internals().controlFor('description').invalid).toBe(true);
    });
  });

  describe('resolvedSamples', () => {
    it('is empty for an unmapped field', async () => {
      await setup();
      expect(internals().resolvedSamples().date).toBeUndefined();
    });

    it('reflects the first data row for the currently-selected column', async () => {
      await setup();
      internals().form.patchValue({ date: 'Date' });
      await fixture.whenStable();

      expect(internals().resolvedSamples().date).toBe('14/07/2026');
    });
  });

  describe('duplicate-column warning', () => {
    it('flags both fields once they share a source column', async () => {
      await setup();
      internals().form.patchValue({ date: 'Date', balance: 'Date' });
      await fixture.whenStable();

      expect(internals().duplicateWarnings().date).toContain('Running balance');
      expect(internals().duplicateWarnings().balance).toContain('Date');
    });
  });

  describe('invalidFieldLabels', () => {
    it('lists every unmapped required field', async () => {
      await setup();
      expect(internals().invalidFieldLabels()).toEqual(['Date', 'Description']);
    });

    it('is empty once every required field is mapped', async () => {
      await setup();
      internals().form.patchValue({ date: 'Date', description: 'Desc' });
      await fixture.whenStable();

      expect(internals().invalidFieldLabels()).toEqual([]);
    });
  });

  describe('amount-mode toggle', () => {
    it('defaults to single-column mode when no debit/credit was prefilled', async () => {
      await setup();
      expect(internals().amountMode()).toBe('single');
    });

    it('defaults to split mode when a saved profile prefilled debit/credit', async () => {
      vi.clearAllMocks();
      detectHeaders.mockResolvedValue(['Date', 'Desc', 'Debit', 'Credit']);
      previewRawRows.mockResolvedValue([
        ['Date', 'Desc', 'Debit', 'Credit'],
        ['14/07/2026', 'Coffee', '3.50', ''],
      ]);
      detectTemplateForFile.mockResolvedValue(SAVED_SPLIT_PROFILE);
      findForBankAndAccount.mockReturnValue(SAVED_SPLIT_PROFILE);

      await TestBed.configureTestingModule({
        imports: [ImportMapStepComponent],
        providers: [
          { provide: CsvImportService, useValue: { detectHeaders, previewRawRows, readSample } },
          {
            provide: MappingProfilesStore,
            useValue: { detectTemplateForFile, findForBankAndAccount },
          },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(ImportMapStepComponent);
      fixture.componentRef.setInput('file', csvFile());
      fixture.componentRef.setInput('accountId', 1);
      await fixture.whenStable();

      expect(internals().amountMode()).toBe('split');
      expect(internals().controlFor('debit').value).toBe('Debit');
      expect(internals().controlFor('credit').value).toBe('Credit');
    });

    it('clears the debit/credit controls when switching back to single-column mode', async () => {
      await setup();
      internals().form.patchValue({ debit: 'Debit', credit: 'Credit' });
      internals().setAmountMode('split');
      await fixture.whenStable();

      internals().setAmountMode('single');
      await fixture.whenStable();

      expect(internals().controlFor('debit').value).toBe('');
      expect(internals().controlFor('credit').value).toBe('');
    });

    it('clears the amount control when switching to split mode', async () => {
      await setup();
      internals().form.patchValue({ amount: 'Amount' });
      await fixture.whenStable();

      internals().setAmountMode('split');
      await fixture.whenStable();

      expect(internals().controlFor('amount').value).toBe('');
    });

    it('is a no-op when set to the mode that is already active', async () => {
      await setup();
      internals().form.patchValue({ amount: 'Amount' });
      await fixture.whenStable();

      internals().setAmountMode('single'); // already single — must not clear `amount`
      await fixture.whenStable();

      expect(internals().controlFor('amount').value).toBe('Amount');
    });
  });

  describe('stepperItems status', () => {
    it('marks a required step incomplete while empty and complete once mapped', async () => {
      await setup();
      expect(
        internals()
          .stepperItems()
          .find((i) => i.id === 'date')?.status,
      ).toBe('incomplete');

      internals().form.patchValue({ date: 'Date' });
      await fixture.whenStable();

      expect(
        internals()
          .stepperItems()
          .find((i) => i.id === 'date')?.status,
      ).toBe('complete');
    });

    it('marks an all-optional step empty while unmapped and complete once anything is mapped', async () => {
      await setup();
      expect(
        internals()
          .stepperItems()
          .find((i) => i.id === 'balance')?.status,
      ).toBe('empty');

      internals().form.patchValue({ balance: 'Amount' });
      await fixture.whenStable();

      expect(
        internals()
          .stepperItems()
          .find((i) => i.id === 'balance')?.status,
      ).toBe('complete');
    });

    it('marks the summary step incomplete until every required field is mapped', async () => {
      await setup();
      expect(
        internals()
          .stepperItems()
          .find((i) => i.id === 'summary')?.status,
      ).toBe('incomplete');

      internals().form.patchValue({ date: 'Date', description: 'Desc' });
      await fixture.whenStable();

      expect(
        internals()
          .stepperItems()
          .find((i) => i.id === 'summary')?.status,
      ).toBe('complete');
    });
  });

  describe('summaryRows', () => {
    it('lists exactly the mapped fields, in COLUMN_FIELD_DEFS order, with column and sample', async () => {
      await setup();
      internals().form.patchValue({ date: 'Date', balance: 'Amount' });
      await fixture.whenStable();

      expect(internals().summaryRows()).toEqual([
        { label: 'Date', column: 'Date', sample: '14/07/2026' },
        { label: 'Running balance', column: 'Amount', sample: '-3.50' },
      ]);
    });

    it('is empty when nothing is mapped', async () => {
      await setup();
      expect(internals().summaryRows()).toEqual([]);
    });
  });
});

type ReadingInternals = {
  readingOpen: () => boolean;
  readingStatementsVm: () => ReadingStatementVm[];
  readingSummaryText: () => string;
  readingNoteText: () => string;
  confirmReading: () => void;
  changeReading: () => void;
  form: {
    patchValue: (value: Record<string, unknown>) => void;
    controls: Record<
      'delimiter' | 'dateFormat' | 'decimalSeparator',
      { setValue: (v: string) => void }
    >;
  };
};

describe('ImportMapStepComponent: how the file is read (TICKET-IMP-16)', () => {
  let fixture: ComponentFixture<ImportMapStepComponent>;

  const detectHeaders = vi.fn().mockResolvedValue([]);
  const previewRawRows = vi.fn();
  const detectTemplateForFile = vi.fn();
  const findForBankAndAccount = vi.fn();

  /** Every date fits both day/month and month/day, so the date format is the one unsure guess. */
  const AMBIGUOUS_ROWS = [
    ['Date', 'Desc', 'Amount'],
    ['01/02/2026', 'Coffee', '-3,50'],
    ['03/04/2026', 'Tea', '-2,10'],
  ];
  const SURE_ROWS = [
    ['Date', 'Desc', 'Amount'],
    ['14/07/2026', 'Coffee', '-3,50'],
  ];

  const mount = async (rows: string[][], profile?: MappingProfile): Promise<void> => {
    vi.clearAllMocks();
    previewRawRows.mockResolvedValue(rows);
    detectTemplateForFile.mockResolvedValue(profile);
    findForBankAndAccount.mockReturnValue(profile);

    await TestBed.configureTestingModule({
      imports: [ImportMapStepComponent],
      providers: [
        { provide: CsvImportService, useValue: { detectHeaders, previewRawRows, readSample } },
        {
          provide: MappingProfilesStore,
          useValue: { detectTemplateForFile, findForBankAndAccount },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ImportMapStepComponent);
    const text = rows.map((row) => row.join(';')).join('\n');
    fixture.componentRef.setInput('file', new File([text], 'bank.csv', { type: 'text/csv' }));
    fixture.componentRef.setInput('accountId', 1);
    await fixture.whenStable();
    // Detection reads the file (a real `File.text()`), which `whenStable` does not wait for.
    await vi.waitFor(() => expect(previewRawRows).toHaveBeenCalled());
    await fixture.whenStable();
  };

  const internals = (): ReadingInternals =>
    fixture.componentInstance as unknown as ReadingInternals;
  const element = (): HTMLElement => {
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };
  const mapColumns = async (): Promise<void> => {
    internals().form.patchValue({ date: 'Date', description: 'Desc', amount: 'Amount' });
    await fixture.whenStable();
  };

  it('folds itself, with the columns showing, when every guess is sure', async () => {
    await mount(SURE_ROWS);

    expect(internals().readingOpen()).toBe(false);
    expect(internals().readingSummaryText()).toBe(
      'Read as ; separated · comma decimals · day/month/year · UTF-8',
    );
    expect(internals().readingNoteText()).toBe('Guessed from the file');
    expect(element().querySelector('app-column-map-stepper')).not.toBeNull();
  });

  it('opens with the unsure setting marked, and holds the columns and the result back', async () => {
    await mount(AMBIGUOUS_ROWS);
    await mapColumns();

    expect(internals().readingOpen()).toBe(true);
    const unsure = internals()
      .readingStatementsVm()
      .filter((row) => row.confidence === 'unsure')
      .map((row) => row.key);
    expect(unsure).toEqual(['dateFormat']);
    expect(internals().readingNoteText()).toBe('Opened because one thing looked unsure.');
    expect(element().querySelector('app-column-map-stepper')).toBeNull();
    expect(fixture.componentInstance.result()).toBeNull();
  });

  it('carries the confirmed settings into the result that is parsed and saved', async () => {
    await mount(AMBIGUOUS_ROWS);
    await mapColumns();

    // What picking "month/day/year" in the section does: write the form control.
    internals().form.controls.dateFormat.setValue('MM/DD/YYYY');
    internals().confirmReading();
    await fixture.whenStable();

    expect(element().querySelector('app-column-map-stepper')).not.toBeNull();
    expect(fixture.componentInstance.result()?.mappingProfile).toMatchObject({
      delimiter: ';',
      headerRows: 1,
      dateFormat: 'MM/DD/YYYY',
      decimalSeparator: ',',
      encoding: 'utf-8',
    });
  });

  it('re-reads the lines, in both encodings, when the separator changes', async () => {
    await mount(AMBIGUOUS_ROWS);
    previewRawRows.mockClear();

    internals().form.controls.delimiter.setValue(',');
    await vi.waitFor(() => expect(previewRawRows).toHaveBeenCalledTimes(2));
    await fixture.whenStable();

    expect(
      previewRawRows.mock.calls.map(([, delimiter, encoding]) => [delimiter, encoding]),
    ).toEqual([
      [',', 'utf-8'],
      [',', 'windows-1252'],
    ]);
    const delimiterRow = internals()
      .readingStatementsVm()
      .find((row) => row.key === 'delimiter');
    expect(delimiterRow?.title).toBe('Columns are split by ,');
  });

  it('does not re-read the lines for a setting that only changes how values parse', async () => {
    await mount(AMBIGUOUS_ROWS);
    previewRawRows.mockClear();

    internals().form.controls.decimalSeparator.setValue('.');
    await fixture.whenStable();

    expect(previewRawRows).not.toHaveBeenCalled();
  });

  it('takes a recognised file’s reading from its saved mapping and folds', async () => {
    await mount(AMBIGUOUS_ROWS, {
      ...SAVED_SPLIT_PROFILE,
      columns: { date: 'Date', description: 'Desc', amount: 'Amount' },
    });

    expect(internals().readingOpen()).toBe(false);
    expect(internals().readingNoteText()).toBe('From your saved mapping "Saved split mapping"');
    expect(
      internals()
        .readingStatementsVm()
        .every((row) => row.confidence === 'sure'),
    ).toBe(true);
    expect(fixture.componentInstance.result()).not.toBeNull();
  });

  it('Change reopens the section and holds the result back until confirmed again', async () => {
    await mount(SURE_ROWS);
    await mapColumns();
    expect(fixture.componentInstance.result()).not.toBeNull();

    internals().changeReading();
    await fixture.whenStable();

    expect(internals().readingOpen()).toBe(true);
    expect(fixture.componentInstance.result()).toBeNull();

    internals().confirmReading();
    expect(fixture.componentInstance.result()).not.toBeNull();
  });
});
