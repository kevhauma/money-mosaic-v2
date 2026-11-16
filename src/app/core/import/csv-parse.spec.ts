import { computeFingerprint } from '@/shared/utils';
import { parseCsvText } from './csv-parse';
import type { CsvParseRequest } from './csv-worker.types';
import { partitionByFingerprint } from './import.service';

const baseRequest = (fileText: string): CsvParseRequest => ({
  fileText,
  delimiter: ';',
  headerRows: 1,
  mapping: { date: 'Date', description: 'Desc', amount: 'Amount' },
  decimalSeparator: ',',
  dateFormat: 'YYYY-MM-DD',
  signConvention: 'as-is',
});

const validRows = (response: ReturnType<typeof parseCsvText>) => {
  if ('error' in response) throw new Error(`unexpected parse error: ${response.error}`);
  if ('headerMismatch' in response) {
    throw new Error(`unexpected header mismatch: ${response.missingColumns.join(', ')}`);
  }
  return { rows: response.rows.filter((row) => row.valid), warnings: response.warnings };
};

describe('parseCsvText', () => {
  it('parses a clean, well-formed file via the default path with no warnings', () => {
    const file = [
      'Date;Desc;Amount',
      '2025-12-31;groceries;-10,00',
      '2025-06-11;rent;-625,00',
      '2025-06-10;shop;-17,35',
      '2025-01-01;salary;2000,00',
    ].join('\n');

    const { rows, warnings } = validRows(parseCsvText(baseRequest(file)));

    expect(rows).toHaveLength(4);
    expect(warnings).toEqual([]);
  });

  it('recovers rows swallowed by a stray opening quote and reports a warning', () => {
    // KBC-style: the description field starts with a literal `"` whose closing `"` is followed by a
    // space, not the delimiter. Default RFC parsing swallows every subsequent (older) line into that
    // one field. Newest-first ordering means the older rows vanish — mirroring the real bug report.
    const file = [
      'Date;Desc;Amount',
      '2025-12-31;groceries;-10,00',
      '2025-06-11;"HUUR" STUDIO 2A;-625,00',
      '2025-06-10;shop;-17,35',
      '2025-01-01;salary;2000,00',
    ].join('\n');

    const { rows, warnings } = validRows(parseCsvText(baseRequest(file)));

    expect(rows).toHaveLength(4);
    expect(warnings.length).toBeGreaterThan(0);
    // The two rows below the swallowing line survive with their real dates intact.
    const dates = rows.map((row) => (row.valid ? row.transaction.bookingDate : '')).sort();
    expect(dates).toEqual(['2025-01-01', '2025-06-10', '2025-06-11', '2025-12-31']);
  });

  it('does not adopt the lenient fallback for legitimately quoted fields', () => {
    // Here the quotes are real RFC field-quoting: they wrap a value containing the `;` delimiter.
    // The default parse is clean, so the fallback must stay off and the delimiter stays inside.
    const file = [
      'Date;Desc;Amount',
      '2025-12-31;"pay; day";-10,00',
      '2025-01-01;salary;2000,00',
    ].join('\n');

    const { rows, warnings } = validRows(parseCsvText(baseRequest(file)));

    expect(rows).toHaveLength(2);
    expect(warnings).toEqual([]);
    const descriptions = rows.map((row) => (row.valid ? row.transaction.rawDescription : ''));
    expect(descriptions).toContain('pay; day');
  });
});

describe('parseCsvText: a line break inside a quoted field (TICKET-IMP-22)', () => {
  const descriptions = (rows: ReturnType<typeof validRows>['rows']) =>
    rows.map((row) => (row.valid ? row.transaction.rawDescription : ''));

  it('parses a fully quoted multi-line field with clean headers and one row per record', () => {
    const file = [
      '"Date";"Desc";"Amount"',
      '"2025-12-31";"groceries";"-10,00"',
      '"2025-06-11";"rent',
      'studio 2A";"-625,00"',
      '"2025-06-10";"shop";"-17,35"',
    ].join('\r\n');

    const response = parseCsvText(baseRequest(file));
    const { rows, warnings } = validRows(response);

    expect('headers' in response && response.headers).toEqual(['Date', 'Desc', 'Amount']);
    expect(rows).toHaveLength(3);
    expect(warnings).toEqual([]);
    expect(descriptions(rows)).toEqual(['groceries', 'rent\r\nstudio 2A', 'shop']);
  });

  it('parses a multi-line field in a partly quoted file as one row without quote marks', () => {
    const file = [
      'Date;Desc;Amount',
      '2025-12-31;groceries;-10,00',
      '2025-06-11;"rent',
      'studio 2A";-625,00',
      '2025-06-10;shop;-17,35',
    ].join('\n');

    const { rows, warnings } = validRows(parseCsvText(baseRequest(file)));

    expect(rows).toHaveLength(3);
    expect(warnings).toEqual([]);
    expect(descriptions(rows)).toEqual(['groceries', 'rent\nstudio 2A', 'shop']);
  });

  it('recovers a stray quote and keeps a legal multi-line field in the same file', () => {
    // Left alone, the stray quote on line 3 swallows everything up to the multi-line field's close.
    const file = [
      'Date;Desc;Amount',
      '2025-12-31;groceries;-10,00',
      '2025-06-11;"HUUR" STUDIO 2A;-625,00',
      '2025-06-10;"shop',
      'note";-17,35',
      '2025-01-01;salary;2000,00',
    ].join('\n');

    const { rows, warnings } = validRows(parseCsvText(baseRequest(file)));

    expect(descriptions(rows)).toEqual(['groceries', '"HUUR" STUDIO 2A', 'shop\nnote', 'salary']);
    expect(warnings).toHaveLength(1);
  });

  it('recovers a stray quote in a file that still starts with a byte-order mark', () => {
    const bom = String.fromCharCode(0xfeff);
    const file =
      bom +
      ['Date;Desc;Amount', '2025-06-11;"HUUR" STUDIO 2A;-625,00', '2025-06-10;shop;-17,35'].join(
        '\n',
      );

    const { rows, warnings } = validRows(parseCsvText(baseRequest(file)));

    expect(descriptions(rows)).toEqual(['"HUUR" STUDIO 2A', 'shop']);
    // The targeted mask, not the quote-off fallback: the BOM did not shift PapaParse's error index.
    expect(warnings).toEqual([expect.stringContaining('as plain text')]);
  });

  it('falls back to the quote-off parse when an unreported swallow breaks the column count', () => {
    // The stray quote closes at a line end, so PapaParse reports no error; the merged row is short.
    const file = [
      'Date;Desc;Amount',
      '2025-06-11;"HUUR STUDIO;-625,00',
      '2025-06-10;shop;-17,35"',
      '2025-01-01;salary;2000,00',
    ].join('\n');

    const response = parseCsvText(baseRequest(file));

    expect('rows' in response && response.rows).toHaveLength(3);
    expect('warnings' in response && response.warnings).toEqual([
      expect.stringContaining('re-parsing without quote handling'),
    ]);
  });

  it('gives every row after a multi-line field its own rawLine', () => {
    const file = [
      'Date;Desc;Amount',
      '2025-12-31;groceries;-10,00',
      '',
      '2025-06-11;"rent',
      'studio 2A";-625,00',
      '2025-06-10;shop;-17,35',
      '2025-01-01;salary;2000,00',
    ].join('\n');

    const { rows } = validRows(parseCsvText(baseRequest(file)));

    expect(rows.map((row) => (row.valid ? row.transaction.rawLine : undefined))).toEqual([
      '2025-12-31;groceries;-10,00',
      '2025-06-11;"rent\nstudio 2A";-625,00',
      '2025-06-10;shop;-17,35',
      '2025-01-01;salary;2000,00',
    ]);
  });

  it('fingerprints a multi-line file stably, so a second import is all duplicates', () => {
    const file = [
      'Date;Desc;Amount',
      '2025-12-31;groceries;-10,00',
      '2025-06-11;"rent',
      'studio 2A";-625,00',
      '2025-06-10;shop;-17,35',
    ].join('\n');
    const fingerprinted = () =>
      validRows(parseCsvText(baseRequest(file))).rows.map((row) => ({
        fingerprint: row.valid
          ? computeFingerprint({
              accountId: 1,
              bookingDate: row.transaction.bookingDate,
              amount: row.transaction.amount,
              description: row.transaction.rawDescription,
            })
          : '',
      }));

    const first = partitionByFingerprint(fingerprinted(), new Set());
    const second = partitionByFingerprint(
      fingerprinted(),
      new Set(first.accepted.map((row) => row.fingerprint)),
    );

    expect(first.accepted).toHaveLength(3);
    expect(second.duplicateCount).toBe(3);
  });
});

describe('parseCsvText: original CSV row capture (TICKET-TXN-06)', () => {
  it('captures each row original physical line as rawLine on the mapped transaction', () => {
    const file = [
      'Date;Desc;Amount',
      '2025-12-31;groceries;-10,00',
      '2025-06-11;rent;-625,00',
    ].join('\n');

    const { rows } = validRows(parseCsvText(baseRequest(file)));

    expect(rows.map((row) => (row.valid ? row.transaction.rawLine : undefined))).toEqual([
      '2025-12-31;groceries;-10,00',
      '2025-06-11;rent;-625,00',
    ]);
  });

  it('captures each row as a header→value rawRow, in column order', () => {
    const file = ['Date;Desc;Amount', '2025-12-31;groceries;-10,00'].join('\n');

    const { rows } = validRows(parseCsvText(baseRequest(file)));

    expect(rows[0].valid && rows[0].transaction.rawRow).toEqual({
      Date: '2025-12-31',
      Desc: 'groceries',
      Amount: '-10,00',
    });
  });
});

describe('parseCsvText: header/mapping mismatch (TICKET-IMP-03)', () => {
  it('reports no mismatch when the mapping matches the file header', () => {
    const file = ['Date;Desc;Amount', '2025-12-31;groceries;-10,00'].join('\n');
    const response = parseCsvText(baseRequest(file));
    expect('headerMismatch' in response).toBe(false);
  });

  it('flags a mapped column missing from the header instead of mapping every row wrong', () => {
    // The mapping expects "Amount", but this file's amount column is named "Bedrag".
    const file = ['Date;Desc;Bedrag', '2025-12-31;groceries;-10,00'].join('\n');
    const response = parseCsvText(baseRequest(file));
    expect('headerMismatch' in response && response.headerMismatch).toBe(true);
    if ('headerMismatch' in response) {
      expect(response.missingColumns).toEqual(['Amount']);
    }
  });

  it('flags a mismatch when the wrong delimiter collapses the header row', () => {
    // The request expects ';' but this file is comma-delimited, so the header parses as one field.
    const file = ['Date,Desc,Amount', '2025-12-31,groceries,-10,00'].join('\n');
    const response = parseCsvText(baseRequest(file));
    expect('headerMismatch' in response && response.headerMismatch).toBe(true);
    if ('headerMismatch' in response) {
      expect(response.missingColumns).toEqual(expect.arrayContaining(['Date', 'Desc', 'Amount']));
    }
  });

  it('does not let a mismatch on one file affect an independent parse of another', () => {
    const mismatched = ['Date;Desc;Bedrag', '2025-12-31;groceries;-10,00'].join('\n');
    const clean = ['Date;Desc;Amount', '2025-12-31;groceries;-10,00'].join('\n');

    const mismatchedResponse = parseCsvText(baseRequest(mismatched));
    const cleanResponse = parseCsvText(baseRequest(clean));

    expect('headerMismatch' in mismatchedResponse).toBe(true);
    expect('headerMismatch' in cleanResponse).toBe(false);
  });
});
