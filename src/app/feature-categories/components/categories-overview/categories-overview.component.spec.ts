import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { CategoriesRepository, type Category } from '@/core/data-access';
import { CategoriesStore } from '@/core/state';
import { withCleanFormatSettings } from '@/shared/utils/format-settings.testing';

import { CategoriesOverviewComponent } from './categories-overview.component';
import { provideFakeApi } from '@/core/data-access/fake-api.testing';

describe('CategoriesOverviewComponent', () => {
  let fixture: ComponentFixture<CategoriesOverviewComponent>;

  const setup = async (providers: unknown[] = []): Promise<void> => {
    await TestBed.configureTestingModule({
      imports: [CategoriesOverviewComponent],
      providers: [...provideFakeApi(), provideRouter([]), ...providers],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoriesOverviewComponent);
  };

  it('should create', async () => {
    await setup();
    await fixture.whenStable();
    expect(fixture.componentInstance).toBeTruthy();
  });

  describe('page header (TICKET-CAT-09)', () => {
    const headerControls = (): string[] =>
      Array.from(
        fixture.nativeElement.querySelectorAll(
          'mm-page-header mm-tabs, mm-page-header input[type="checkbox"], mm-page-header button',
        ) as NodeListOf<HTMLElement>,
      ).map((el) =>
        el.tagName === 'BUTTON' ? `button[${el.textContent?.trim()}]` : el.tagName.toLowerCase(),
      );

    it('renders the view switch inside the header and nowhere in the body', async () => {
      await setup();
      fixture.detectChanges();
      const page: HTMLElement = fixture.nativeElement;
      const header = page.querySelector('mm-page-header');

      const allTabs = Array.from(page.querySelectorAll('mm-tabs') as NodeListOf<HTMLElement>);
      expect(allTabs).toHaveLength(1);
      expect(header?.contains(allTabs[0])).toBe(true);
    });

    it('orders the header switch · show-archived · create', async () => {
      await setup();
      fixture.detectChanges();

      expect(headerControls()).toEqual(['mm-tabs', 'input', 'button[Add category]']);
    });

    it("puts the switch in the start group and this tab's own controls in the end group (TICKET-UI-24)", async () => {
      await setup();
      fixture.detectChanges();
      const header = fixture.nativeElement.querySelector('mm-page-header') as HTMLElement;
      const startGroup = header.querySelector('.mm-page-actions-start');
      const endGroup = header.querySelector('.mm-page-actions');

      const tabs = header.querySelector('mm-tabs');
      const toggle = header.querySelector('input[type="checkbox"]');
      const addButton = Array.from(header.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Add category',
      );

      expect(startGroup?.contains(tabs as Node)).toBe(true);
      expect(endGroup?.contains(tabs as Node)).toBe(false);
      expect(endGroup?.contains(toggle as Node)).toBe(true);
      expect(endGroup?.contains(addButton as Node)).toBe(true);
    });

    it('keeps the switch routing between /categories and /rules', async () => {
      await setup();
      fixture.detectChanges();

      const hrefs = Array.from(
        fixture.nativeElement.querySelectorAll(
          'mm-page-header mm-tabs a',
        ) as NodeListOf<HTMLAnchorElement>,
      ).map((a) => a.getAttribute('href'));

      expect(hrefs).toEqual(['/categories', '/categories/rules']);
    });

    it('keeps the action row wrapping at 375px', async () => {
      await setup();
      fixture.detectChanges();

      const actions = fixture.nativeElement.querySelector('div.mm-page-actions') as HTMLElement;
      expect(actions.classList.contains('flex-wrap')).toBe(true);
    });
  });

  it('renders no subtitle and no range control — the page has no date-scoped content (TICKET-UI-22/UI-23)', async () => {
    await setup();
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;

    expect(page.querySelector('mm-page-header h1')?.textContent?.trim()).toBe('Categories');
    expect(page.querySelector('mm-page-header .mm-page-title p')).toBeNull();
    expect(page.querySelector('mm-range-picker')).toBeNull();
  });

  it('shows a loading skeleton, not the "no categories yet" empty state, before CategoriesStore hydrates (TICKET-PERF-07)', async () => {
    const categoriesRepository = { getAll: vi.fn().mockReturnValue(new Promise(() => {})) };
    await setup([{ provide: CategoriesRepository, useValue: categoriesRepository }]);

    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.skeleton')).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('No categories yet');
  });

  it('shows the server’s reason when a delete is refused, and keeps the category (TICKET-CAT-12)', async () => {
    const message = 'This category cannot be deleted while the rule "Delhaize" assigns it.';
    const rent: Category = {
      id: 1,
      name: 'Rent',
      kind: 'expense',
      color: '#7F77DD',
      icon: 'tag',
      archived: false,
      isSystem: false,
    };
    await setup([
      {
        provide: CategoriesRepository,
        useValue: {
          getAll: vi.fn().mockResolvedValue([rent]),
          remove: vi.fn().mockRejectedValue(new Error(message)),
        },
      },
    ]);
    await TestBed.inject(CategoriesStore).hydrate();
    const component = fixture.componentInstance;

    component['deleteConfirm'].request(rent);
    await component['deleteConfirmed']();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(message);
    expect(
      TestBed.inject(CategoriesStore)
        .categories()
        .map((c) => c.id),
    ).toEqual([1]);
  });

  describe('applicability window (TICKET-CAT-10)', () => {
    withCleanFormatSettings();

    const category = (overrides: Partial<Category> = {}): Category => ({
      id: 1,
      name: 'Rent',
      kind: 'expense',
      color: '#7F77DD',
      icon: 'tag',
      archived: false,
      isSystem: false,
      ...overrides,
    });

    const renderWith = async (categories: Category[]): Promise<HTMLElement> => {
      await setup([
        {
          provide: CategoriesRepository,
          useValue: { getAll: vi.fn().mockResolvedValue(categories) },
        },
      ]);
      await TestBed.inject(CategoriesStore).hydrate();
      fixture.detectChanges();
      return fixture.nativeElement;
    };

    /** The row's badges, minus the kind badge every row carries. */
    const endedBadges = (host: HTMLElement): string[] =>
      [...host.querySelectorAll('tbody mm-badge')]
        .map((badge) => badge.textContent?.trim() ?? '')
        .filter((text) => text.startsWith('Ended'));

    it('marks a category whose window has closed, with the date in words', async () => {
      const host = await renderWith([category({ activeUntil: '2023-06-30' })]);

      expect(endedBadges(host)).toEqual(['Ended 30/06/2023']);
    });

    it('marks nothing for an end date still in the future', async () => {
      expect(endedBadges(await renderWith([category({ activeUntil: '2099-01-01' })]))).toEqual([]);
    });

    it('marks nothing for a category with no window at all', async () => {
      expect(endedBadges(await renderWith([category()]))).toEqual([]);
    });

    it('marks nothing for an open-ended window that has merely started', async () => {
      expect(endedBadges(await renderWith([category({ activeFrom: '2020-01-01' })]))).toEqual([]);
    });

    it('renders the badge in the archived list too — ended and archived are independent axes', async () => {
      const host = await renderWith([category({ archived: true, activeUntil: '2023-06-30' })]);

      // Archived rows are hidden until the toggle is on, so nothing shows yet.
      expect(endedBadges(host)).toEqual([]);

      (host.querySelector('mm-page-header input[type="checkbox"]') as HTMLInputElement).click();
      fixture.detectChanges();

      expect(endedBadges(host)).toEqual(['Ended 30/06/2023']);
    });
  });

  describe('reorder arrows follow the visible list (TICKET-NG-18)', () => {
    const category = (id: number, name: string, archived = false): Category => ({
      id,
      name,
      kind: 'expense',
      color: '#7F77DD',
      icon: 'tag',
      archived,
      isSystem: false,
      sortOrder: id,
    });

    type Row = { category: Category; isFirst: boolean; isLast: boolean };
    const rows = (): Row[] => fixture.componentInstance['categoryRows']();
    const names = (): string[] => rows().map((row) => row.category.name);
    const arrows = (): [string, boolean, boolean][] =>
      rows().map((row) => [row.category.name, row.isFirst, row.isLast]);
    const renderedNames = (): string[] =>
      [...fixture.nativeElement.querySelectorAll('tbody tr')].map(
        (tr: HTMLElement) => tr.textContent ?? '',
      );

    beforeEach(async () => {
      await setup([
        {
          provide: CategoriesRepository,
          useValue: {
            getAll: vi
              .fn()
              .mockResolvedValue([
                category(1, 'Food'),
                category(2, 'Old', true),
                category(3, 'Fuel'),
              ]),
            update: vi.fn().mockResolvedValue(1),
            bulkUpdateSortOrder: vi.fn().mockResolvedValue(undefined),
          },
        },
      ]);
      await TestBed.inject(CategoriesStore).hydrate();
      fixture.detectChanges();
    });

    it('archived hidden: up on Fuel shows Fuel, Food — and Old keeps its place between them', async () => {
      expect(arrows()).toEqual([
        ['Food', true, false],
        ['Fuel', false, true],
      ]);

      fixture.componentInstance['moveCategory'](rows()[1].category, 'up');
      await vi.waitFor(() => expect(names()).toEqual(['Fuel', 'Food']));
      fixture.detectChanges();

      expect(renderedNames()[0]).toContain('Fuel');
      expect(renderedNames()[1]).toContain('Food');
      expect(arrows()).toEqual([
        ['Fuel', true, false],
        ['Food', false, true],
      ]);
      expect(
        TestBed.inject(CategoriesStore)
          .categories()
          .map((c) => c.name),
      ).toEqual(['Fuel', 'Old', 'Food']);
    });

    it('archived shown: up on Fuel swaps it with Old, and the arrows measure the full list', async () => {
      fixture.componentInstance['showArchived'].set(true);
      fixture.detectChanges();
      expect(arrows()).toEqual([
        ['Food', true, false],
        ['Old', false, false],
        ['Fuel', false, true],
      ]);

      fixture.componentInstance['moveCategory'](rows()[2].category, 'up');

      await vi.waitFor(() => expect(names()).toEqual(['Food', 'Fuel', 'Old']));
    });
  });
});
