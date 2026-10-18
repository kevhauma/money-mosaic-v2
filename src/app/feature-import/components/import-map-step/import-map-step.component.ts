import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  SIGN_CONVENTIONS,
  type CsvEncoding,
  type DateFormat,
  type MappingProfile,
  type MappingProfileColumns,
  type SignConvention,
} from '@/core/data-access';
import {
  CsvImportService,
  guessReadingOptions,
  type DuplicateHandling,
  type ParsedRowResult,
  type ReadingOptions,
} from '@/core/import';
import { EMPTY_DUPLICATE_SCAN, type DuplicateScanVm } from '../../duplicate-scan';
import {
  AlertComponent,
  BadgeComponent,
  DividerComponent,
  FieldsetComponent,
  FlexComponent,
  LabelComponent,
  SelectComponent,
  TableComponent,
  TypographyComponent,
} from '@/shared/ui';
import { MappingProfilesStore } from '../../mapping-profiles.store';
import {
  COLUMN_FIELD_DEFS,
  SIGN_CONVENTION_LABELS,
  duplicateWarnings as computeDuplicateWarnings,
  invalidFieldLabels as computeInvalidFieldLabels,
  resolvedSamples as computeResolvedSamples,
  summaryRows as computeSummaryRows,
  type ColumnFieldDef,
  type ColumnFieldKey,
  type ImportMappingResult,
  type MapperSummaryRow,
} from '../../column-mapping';
import {
  MAPPER_STEPS,
  stepStatus as computeStepStatus,
  type MapperStepId,
  type MapperStepTrackerItem,
} from '../../mapper-steps';
import { ColumnMapStepperComponent } from '../column-map-stepper/column-map-stepper.component';
import { ColumnMapSimpleFieldComponent } from '../column-map-simple-field/column-map-simple-field.component';
import {
  ColumnMapAmountFieldComponent,
  type AmountMode,
} from '../column-map-amount-field/column-map-amount-field.component';
import { ColumnMapCounterpartyFieldComponent } from '../column-map-counterparty-field/column-map-counterparty-field.component';
import { ColumnMapSummaryStepComponent } from '../column-map-summary-step/column-map-summary-step.component';
import { ImportPreviewStepComponent } from '../import-preview-step/import-preview-step.component';
import { ImportReadingSectionComponent } from '../import-reading-section/import-reading-section.component';
import {
  RECOGNISED_CONFIDENCE,
  allSure,
  readingLines,
  readingNote,
  readingSource,
  readingStatements,
  readingSummary,
  splitGuess,
  type ReadingConfidence,
  type ReadingControls,
  type ReadingLineVm,
  type ReadingStatementVm,
} from '../../reading-statements';

@Component({
  selector: 'app-import-map-step',
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    BadgeComponent,
    ColumnMapStepperComponent,
    ColumnMapSimpleFieldComponent,
    ColumnMapAmountFieldComponent,
    ColumnMapCounterpartyFieldComponent,
    ColumnMapSummaryStepComponent,
    DividerComponent,
    FieldsetComponent,
    FlexComponent,
    ImportPreviewStepComponent,
    ImportReadingSectionComponent,
    LabelComponent,
    SelectComponent,
    TableComponent,
    TypographyComponent,
  ],
  templateUrl: './import-map-step.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportMapStepComponent {
  readonly file = input.required<File>();
  readonly accountId = input.required<number>();
  readonly result = model<ImportMappingResult | null>(null);

  // Wizard-owned parse-state display values (TICKET-IMP-09) — the actual debounced worker-parse
  // pipeline stays in ImportWizardComponent (it's wizard-lifecycle logic tied to batch auto-commit);
  // only the resulting read-only values are pushed down so the row preview can render here, beside
  // the raw file preview.
  readonly parsedRows = input<ParsedRowResult[]>([]);
  // `parseError`/`headerMismatchMessage` are read in the template only via
  // `@else if (fn(); as alias)` (import-map-step.component.html:197,201), which fallow's input
  // analysis doesn't resolve — it reports both as unused inputs. Fallow 3.5.1 ignores both
  // `fallow-ignore-next-line` and `fallow-ignore-file` for this family (it parses the comment,
  // then reports it stale *and* still emits the finding), so the two live in the committed
  // baseline instead: `.fallow/baseline.json`, see TICKET-CLEANUP-06.
  readonly parseError = input<string | null>(null);
  readonly headerMismatchMessage = input<string | null>(null);
  readonly parsing = input(false);
  readonly parseWarnings = input<string[]>([]);

  // Wizard-owned "apply to remaining files" state (TICKET-IMP-09) — gating/state stay wizard-owned
  // (tied to `runCommit()`/`batchMapping`); the checkbox itself renders in the always-visible
  // global options here, not gated behind the guided flow reaching Summary.
  readonly canOfferApplyToRemaining = input(false);
  readonly remainingFilesCount = input(0);
  readonly applyToRemaining = model(false);

  // Wizard-owned duplicate scan (TICKET-IMP-14) — the session runs the same partition the commit
  // will and joins it into one view-model (`duplicate-scan.ts`); this step renders it and relays
  // the user's choice back up.
  readonly duplicateScan = input<DuplicateScanVm>(EMPTY_DUPLICATE_SCAN);
  readonly duplicateHandling = model<DuplicateHandling>('skip');

  protected readonly signConventionOptions = SIGN_CONVENTIONS.map((value) => ({
    value,
    label: SIGN_CONVENTION_LABELS[value],
  }));

  private readonly csvImportService = inject(CsvImportService);
  private readonly mappingProfilesStore = inject(MappingProfilesStore);
  private readonly formBuilder = inject(FormBuilder);

  protected readonly loading = signal(true);
  protected readonly headers = signal<string[]>([]);
  protected readonly previewRows = signal<string[][]>([]);
  protected readonly detectedPreset = signal<MappingProfile | null>(null);
  protected readonly usedSavedProfile = signal(false);

  // "How the file is read" (TICKET-IMP-16). While it is open the columns and previews wait and
  // `result` stays null, so nothing is parsed with a reading the user has not confirmed yet.
  protected readonly readingOpen = signal(false);
  private readonly readingConfidence = signal<ReadingConfidence>(RECOGNISED_CONFIDENCE);
  private readonly recognisedFrom = signal<string | null>(null);
  /** The same first lines read with the other encoding — what the encoding options preview. */
  private readonly otherEncodingRows = signal<string[][]>([]);
  /** Bumped per re-read, so a slow read never overwrites the lines of a newer setting. */
  private previewToken = 0;

  protected readonly form = this.formBuilder.nonNullable.group({
    name: ['Custom mapping', Validators.required],
    delimiter: [';', Validators.required],
    decimalSeparator: [',', Validators.required],
    dateFormat: ['DD/MM/YYYY' as DateFormat, Validators.required],
    encoding: ['utf-8' as CsvEncoding, Validators.required],
    headerRows: [1, [Validators.required, Validators.min(1)]],
    signConvention: ['as-is' as SignConvention, Validators.required],
    date: ['', Validators.required],
    amount: [''],
    debit: [''],
    credit: [''],
    description: ['', Validators.required],
    counterpartyName: [''],
    counterpartyIban: [''],
    ownIban: [''],
    balance: [''],
    rememberForAccount: [false],
  });

  /** The five reading controls, handed to the section so its radios bind to them directly. */
  protected readonly readingControls: ReadingControls = {
    encoding: this.form.controls.encoding,
    delimiter: this.form.controls.delimiter,
    headerRows: this.form.controls.headerRows,
    dateFormat: this.form.controls.dateFormat,
    decimalSeparator: this.form.controls.decimalSeparator,
  };

  /** Which guided-flow step is expanded for editing right now — never `null`; the flow's terminus
   * is the `'summary'` step rather than an empty active field (TICKET-IMP-09). */
  protected readonly activeStepId = signal<MapperStepId>('date');

  /** Single-vs-split display mode for the Amount step (TICKET-IMP-09) — transient UI state, not
   * persisted; defaults from whichever of `amount`/`debit`+`credit` a preset/saved-profile prefill
   * populated. */
  protected readonly amountMode = signal<AmountMode>('single');

  private readonly formValue = toSignal(this.form.valueChanges, {
    initialValue: this.form.getRawValue(),
  });

  protected readonly readingOptions = computed<ReadingOptions>(() => {
    this.formValue();
    const { encoding, delimiter, headerRows, dateFormat, decimalSeparator } =
      this.form.getRawValue();
    return { encoding, delimiter, headerRows, dateFormat, decimalSeparator };
  });

  protected readonly readingStatementsVm = computed<ReadingStatementVm[]>(() =>
    readingStatements({
      rows: this.previewRows(),
      otherEncodingRows: this.otherEncodingRows(),
      options: this.readingOptions(),
      confidence: this.readingConfidence(),
    }),
  );
  protected readonly readingLinesVm = computed<ReadingLineVm[]>(() =>
    readingLines(this.previewRows(), this.readingOptions().headerRows),
  );
  protected readonly readingSummaryText = computed(() => readingSummary(this.readingOptions()));
  protected readonly readingNoteText = computed(() =>
    readingNote(this.readingConfidence(), this.recognisedFrom(), this.readingOpen()),
  );

  /** The active step's live resolved sample(s) — the first data row's value for whichever column is
   * currently selected, per individual form control (TICKET-IMP-07; unchanged by the step regrouping). */
  protected readonly resolvedSamples = computed<Partial<Record<ColumnFieldKey, string>>>(() =>
    computeResolvedSamples(this.formValue(), this.headers(), this.previewRows()),
  );

  /** Non-blocking "also mapped to X" warning for any two fields sharing the same source column
   * (TICKET-IMP-07; unchanged by the step regrouping). */
  protected readonly duplicateWarnings = computed<Partial<Record<ColumnFieldKey, string>>>(() =>
    computeDuplicateWarnings(this.formValue()),
  );

  /** Required column fields still unmapped — surfaced so the wizard's Confirm/Next button can name
   * what's blocking it (TICKET-IMP-07; unchanged by the step regrouping). */
  readonly invalidFieldLabels = computed<string[]>(() =>
    computeInvalidFieldLabels(this.formValue()),
  );

  /** The horizontal tracker's precomputed items — done/current/upcoming state plus a valid/set
   * status; every step is freely clickable, so the user can jump anywhere in the guided flow, not
   * just backward. */
  protected readonly stepperItems = computed<MapperStepTrackerItem[]>(() => {
    const activeIndex = MAPPER_STEPS.findIndex((step) => step.id === this.activeStepId());
    return MAPPER_STEPS.map((step, index) => ({
      id: step.id,
      label: step.label,
      state: index < activeIndex ? 'done' : index === activeIndex ? 'current' : 'upcoming',
      status: computeStepStatus(step, this.formValue()),
    }));
  });

  /** The Summary step's recap — every field that's actually mapped, in `COLUMN_FIELD_DEFS` order. */
  protected readonly summaryRows = computed<MapperSummaryRow[]>(() =>
    computeSummaryRows(this.formValue(), this.headers(), this.previewRows()),
  );

  /** Row-preview valid/invalid counts, shown as badges beside the "Row preview" header rather than
   * inside `ImportPreviewStepComponent` itself — computed from the same `parsedRows` input that
   * component renders, so the two never disagree. */
  protected readonly validRowCount = computed(
    () => this.parsedRows().filter((row) => row.valid).length,
  );
  protected readonly invalidRowCount = computed(
    () => this.parsedRows().length - this.validRowCount(),
  );

  protected setDuplicateHandling(handling: DuplicateHandling): void {
    this.duplicateHandling.set(handling);
  }

  // Tracks the file we last ran detection for, so re-detection reacts to the file reference itself
  // rather than a one-shot flag — correctness no longer depends on the wizard destroying/recreating
  // this component between files (CR-1.5).
  private detectedFile: File | null = null;

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.updateResult());
    // The section's radios write these controls directly; the three that change how the lines
    // split or decode re-read them, so the evidence always describes the file as now read.
    const { delimiter, encoding, headerRows } = this.form.controls;
    merge(delimiter.valueChanges, encoding.valueChanges, headerRows.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.refreshPreview());
    effect(() => {
      const file = this.file();
      if (file === this.detectedFile) return;
      this.detectedFile = file;
      void this.detectAndPrefill(file);
    });
  }

  private async detectAndPrefill(file: File): Promise<void> {
    this.loading.set(true);
    try {
      const { text, utf8Valid } = await this.csvImportService.readSample(file);
      const guessed = splitGuess(guessReadingOptions(text, utf8Valid));

      const preset =
        (await this.mappingProfilesStore.detectTemplateForFile((encoding) =>
          this.csvImportService.detectHeaders(file, guessed.options.delimiter, encoding),
        )) ?? null;
      const savedProfile = preset
        ? this.mappingProfilesStore.findForBankAndAccount(preset.bankPreset, this.accountId())
        : undefined;

      this.detectedPreset.set(preset);
      this.usedSavedProfile.set(!!savedProfile);

      // A recognised file takes its reading from its mapping; anything else from the guess, and
      // only opens the section when the guess is unsure of something.
      const recognisedFrom = readingSource(savedProfile?.name, preset?.name);
      const confidence = recognisedFrom ? RECOGNISED_CONFIDENCE : guessed.confidence;
      this.recognisedFrom.set(recognisedFrom);
      this.readingConfidence.set(confidence);
      this.readingOpen.set(!allSure(confidence));

      if (savedProfile) {
        this.form.patchValue({
          name: savedProfile.name,
          delimiter: savedProfile.delimiter,
          decimalSeparator: savedProfile.decimalSeparator,
          dateFormat: savedProfile.dateFormat,
          encoding: savedProfile.encoding,
          headerRows: savedProfile.headerRows,
          signConvention: savedProfile.signConvention,
          ...savedProfile.columns,
          rememberForAccount: true,
        });
        // A saved mapping profile already has every column mapped — skip straight to the Summary
        // step instead of walking the guided flow again.
        this.activeStepId.set('summary');
      } else if (preset) {
        this.form.patchValue({
          name: preset.name,
          delimiter: preset.delimiter,
          decimalSeparator: preset.decimalSeparator,
          dateFormat: preset.dateFormat,
          encoding: preset.encoding,
          headerRows: preset.headerRows,
          signConvention: preset.signConvention,
          ...preset.columns,
        });
      } else {
        this.form.patchValue({ ...guessed.options, name: 'Custom mapping' });
      }

      const rawValue = this.form.getRawValue();
      this.amountMode.set(rawValue.debit || rawValue.credit ? 'split' : 'single');

      await this.refreshPreview();
    } finally {
      this.loading.set(false);
    }
  }

  private async refreshPreview(): Promise<void> {
    const token = ++this.previewToken;
    const { delimiter, encoding, headerRows } = this.form.getRawValue();
    const otherEncoding = encoding === 'utf-8' ? 'windows-1252' : 'utf-8';
    const [rows, otherRows] = await Promise.all(
      [encoding, otherEncoding].map((readAs) =>
        this.csvImportService.previewRawRows(this.file(), delimiter, readAs, headerRows + 20),
      ),
    );
    if (token !== this.previewToken) return;
    this.headers.set(rows[headerRows - 1] ?? []);
    this.previewRows.set(rows);
    this.otherEncodingRows.set(otherRows);
  }

  protected confirmReading(): void {
    this.readingOpen.set(false);
    this.updateResult();
  }

  protected changeReading(): void {
    this.readingOpen.set(true);
    this.updateResult();
  }

  /** Type-safe dynamic control lookup for the template, since `form.controls['x']` doesn't narrow. */
  protected controlFor(key: ColumnFieldKey): FormControl<string> {
    return this.form.controls[key];
  }

  /** Looks up a single-select step's field definition by key — returns the same `COLUMN_FIELD_DEFS`
   * object reference every call, so passing it as a template input doesn't churn the child's
   * `OnPush` change detection with a fresh object literal each cycle. */
  protected fieldDef(key: ColumnFieldKey): ColumnFieldDef {
    return COLUMN_FIELD_DEFS.find((field) => field.key === key)!;
  }

  /** Switches the Amount step's mode, clearing the now-inactive control(s) so a stale `debit`/
   * `credit` (or `amount`) value never silently survives into a saved/reused `MappingProfile` after
   * the user switches away from it (`resolveAmount` gives `amount` priority whenever it's truthy). */
  protected setAmountMode(mode: AmountMode): void {
    if (mode === this.amountMode()) return;
    this.amountMode.set(mode);
    if (mode === 'single') {
      this.form.patchValue({ debit: '', credit: '' });
    } else {
      this.form.patchValue({ amount: '' });
    }
  }

  /** Opens any step for editing — collapsing whichever step was previously active and marking its
   * controls touched, so a skipped required field's error surfaces once the user moves away from
   * it. Every step is reachable, including jumping ahead past ones not yet visited. */
  protected openStep(id: MapperStepId): void {
    const current = this.activeStepId();
    if (id === current) return;

    this.markStepTouched(current);
    this.activeStepId.set(id);
  }

  /** Advances the guided flow past `id` once every required control in that step is valid — a
   * no-op while a required field is still empty. */
  protected advanceFrom(id: MapperStepId): void {
    this.markStepTouched(id);
    if (this.isStepBlocked(id)) return;

    const currentIndex = MAPPER_STEPS.findIndex((step) => step.id === id);
    const next = MAPPER_STEPS[currentIndex + 1];
    if (next) this.activeStepId.set(next.id);
  }
  protected returnFrom(id: MapperStepId): void {
    this.markStepTouched(id);
    if (this.isStepBlocked(id)) return;

    const currentIndex = MAPPER_STEPS.findIndex((step) => step.id === id);
    const previous = MAPPER_STEPS[currentIndex - 1];
    if (previous) this.activeStepId.set(previous.id);
  }

  private markStepTouched(id: MapperStepId): void {
    const step = MAPPER_STEPS.find((s) => s.id === id);
    step?.keys.forEach((key) => this.controlFor(key).markAsTouched());
  }

  private isStepBlocked(id: MapperStepId): boolean {
    const step = MAPPER_STEPS.find((s) => s.id === id);
    return (
      step?.keys.some((key) => {
        const def = COLUMN_FIELD_DEFS.find((f) => f.key === key);
        return !!def?.required && this.controlFor(key).invalid;
      }) ?? false
    );
  }

  private updateResult(): void {
    if (this.form.invalid || this.readingOpen()) {
      this.result.set(null);
      return;
    }

    const value = this.form.getRawValue();
    const columns: MappingProfileColumns = {
      date: value.date,
      amount: value.amount || undefined,
      debit: value.debit || undefined,
      credit: value.credit || undefined,
      description: value.description,
      counterpartyName: value.counterpartyName || undefined,
      counterpartyIban: value.counterpartyIban || undefined,
      ownIban: value.ownIban || undefined,
      balance: value.balance || undefined,
    };

    this.result.set({
      mappingProfile: {
        name: value.name,
        bankPreset: this.detectedPreset()?.bankPreset,
        headerSignature: value.rememberForAccount ? this.headers() : undefined,
        delimiter: value.delimiter,
        decimalSeparator: value.decimalSeparator,
        dateFormat: value.dateFormat,
        encoding: value.encoding,
        headerRows: value.headerRows,
        signConvention: value.signConvention,
        columns,
        defaultAccountId: value.rememberForAccount ? this.accountId() : undefined,
      },
    });
  }
}
