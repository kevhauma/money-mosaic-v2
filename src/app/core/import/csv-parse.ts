import Papa from 'papaparse';
import { findMissingMappedColumns, mapRows, type ParsedRowResult } from './csv-row-mapper';
import type { CsvParseRequest, CsvParseResponse } from './csv-worker.types';

// A control char (SOH) that never occurs in decoded bank-CSV text. It masks a stray quote so
// PapaParse reads it as text, and is passed as quoteChar to disable quoting on the lenient
// re-parse (see parseCsvText). Built via fromCharCode so no literal control byte lives in the source.
const NO_QUOTE_CHAR = String.fromCharCode(1);
// PapaParse keeps any of these inside a quoted field, so counting them in a row's cells tells how
// many physical lines that row spans.
const LINE_BREAK = /\r\n|\r|\n/;

type Rows = string[][];

const parseWith = (text: string, delimiter: string, quoteChar?: string) =>
  Papa.parse<string[]>(text, {
    delimiter,
    header: false,
    skipEmptyLines: true,
    worker: false,
    ...(quoteChar !== undefined ? { quoteChar } : {}),
  });

const firstQuoteError = (result: Papa.ParseResult<string[]>) =>
  result.errors.find((error) => error.type === 'Quotes');

/** True when every row below the header row(s) has the header's column count. */
const hasHeaderWidth = (rows: Rows, headerRows: number): boolean => {
  const width = rows[headerRows - 1]?.length;
  return rows.slice(headerRows).every((row) => row.length === width);
};

/**
 * Parses with RFC quoting, masking stray quotes one at a time until PapaParse stops reporting a
 * quote error. A stray quote is one that opens a field but never closes it properly, so the error
 * points at it; every legal quoted field (a delimiter or a line break inside it) keeps its quoting.
 * Each pass masks one quote, so the loop ends after at most as many passes as the text has quotes.
 */
const parseMaskingStrayQuotes = (text: string, delimiter: string) => {
  let masked = text;
  let maskedCount = 0;
  let result = parseWith(masked, delimiter);
  const firstRowCount = result.data.length;
  let error = firstQuoteError(result);
  // PapaParse reports the index just past the field's opening quote.
  while (error?.index !== undefined && masked[error.index - 1] === '"') {
    masked = masked.slice(0, error.index - 1) + NO_QUOTE_CHAR + masked.slice(error.index);
    maskedCount++;
    result = parseWith(masked, delimiter);
    error = firstQuoteError(result);
  }
  const rows = result.data.map((row) => row.map((cell) => cell.replaceAll(NO_QUOTE_CHAR, '"')));
  return { rows, maskedCount, recovered: rows.length - firstRowCount, unresolvedError: error };
};

/**
 * Each parsed row's original text, taken from the physical lines it spans (one, plus one per line
 * break inside its cells). Blank lines between records are skipped, as PapaParse skips them.
 */
const originalLines = (text: string, rows: Rows, delimiter: string): string[] => {
  const lines = text.split(LINE_BREAK);
  let next = 0;
  return rows.map((row) => {
    while (lines[next] === '') next++;
    const span = row.join(delimiter).split(LINE_BREAK).length;
    const rawLine = lines.slice(next, next + span).join('\n');
    next += span;
    return rawLine;
  });
};

/**
 * Parses CSV text into mapped transaction rows, recovering from quote-swallowing.
 *
 * Some bank exports (e.g. KBC) use `"` as a literal character inside `;`-delimited fields rather
 * than as RFC-4180 field quoting. When such a `"` opens a field but its closing `"` isn't followed
 * by a delimiter, PapaParse keeps scanning across newlines for a "properly terminated" quote and
 * merges the following lines into that one field. PapaParse reports that as a quote error, so the
 * offending quote is masked and the text re-parsed (`parseMaskingStrayQuotes`) — a legal quoted
 * field, even one holding a line break, is left alone (TICKET-IMP-22).
 *
 * A swallow PapaParse does not report shows up as rows without the header's column count. Only
 * then is the file re-parsed with quoting off, and that parse is adopted only when it recovers more
 * rows and every row has the header's column count. Any residual problem is reported via
 * `warnings`, so nothing fails silently.
 */
export const parseCsvText = (request: CsvParseRequest): CsvParseResponse => {
  // PapaParse strips a leading BOM itself, which would shift the quote-error index by one.
  const text = request.fileText.replace(/^\uFEFF/, '');
  const strict = parseMaskingStrayQuotes(text, request.delimiter);
  let rows = strict.rows;
  const warnings: string[] = [];

  if (strict.maskedCount > 0) {
    warnings.push(
      `${strict.recovered} row(s) were merged by stray quote characters and recovered by reading ` +
        `${strict.maskedCount} quote(s) as plain text.`,
    );
  }

  const lenient = hasHeaderWidth(rows, request.headerRows)
    ? undefined
    : parseWith(text, request.delimiter, NO_QUOTE_CHAR).data;
  if (lenient && lenient.length > rows.length && hasHeaderWidth(lenient, request.headerRows)) {
    warnings.push(
      `${lenient.length - rows.length} row(s) were merged by stray quote characters and recovered ` +
        `by re-parsing without quote handling.`,
    );
    rows = lenient;
  } else if (strict.unresolvedError) {
    const { row } = strict.unresolvedError;
    const where = typeof row === 'number' ? ` near line ${row + 1}` : '';
    warnings.push(`Stray quote characters detected${where}; some rows may be malformed.`);
  }

  const headers = rows[request.headerRows - 1] ?? [];

  const missingColumns = findMissingMappedColumns(headers, request.mapping);
  if (missingColumns.length > 0) {
    return { headerMismatch: true, missingColumns, headers };
  }

  const dataRows = rows.slice(request.headerRows);
  const rawRows: Record<string, string>[] = dataRows.map((row) => {
    const rawRow: Record<string, string> = {};
    headers.forEach((header, index) => {
      rawRow[header] = row[index] ?? '';
    });
    return rawRow;
  });

  const mapped = mapRows(rawRows, request.mapping, {
    decimalSeparator: request.decimalSeparator,
    dateFormat: request.dateFormat,
    signConvention: request.signConvention,
  });

  // Captures each row's original CSV data for the "Original CSV row" detail view (TICKET-TXN-06).
  // `rawRow` (header → cell, in column order) is `rawRows[index]`, aligned with `mapped[index]` by
  // construction (both derive from `dataRows`). `rawLine` comes from the physical lines each parsed
  // row spans, so a row after a multi-line field still gets its own line (TICKET-IMP-22).
  const dataLines = originalLines(text, rows, request.delimiter).slice(request.headerRows);
  const results: ParsedRowResult[] = mapped.map((row, index) =>
    row.valid
      ? {
          ...row,
          transaction: { ...row.transaction, rawLine: dataLines[index], rawRow: rawRows[index] },
        }
      : row,
  );

  return { headers, rows: results, warnings };
};
