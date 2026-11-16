import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * `date-buckets.ts` owns `MS_PER_DAY` and the UTC-midnight parse (TICKET-SOLID-11). A private copy
 * agrees with it today and drifts tomorrow, so a new one is a failing test rather than a review
 * comment. Specs are exempt: a fixture may well spell out a UTC timestamp.
 */
const APP_ROOT = join(process.cwd(), 'src', 'app');
const CANONICAL = ['shared', 'utils', 'date-buckets.ts'].join(sep);
const PRIVATE_COPY = /const MS_PER_DAY\s*=|T00:00:00Z/;

const sourceFilesUnder = (directory: string): string[] =>
  readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return sourceFilesUnder(path);
    return entry.endsWith('.ts') && !entry.endsWith('.spec.ts') ? [path] : [];
  });

const filesWithPrivateCopies = (files: string[], read: (path: string) => string): string[] =>
  files
    .map((path) => relative(APP_ROOT, path))
    .filter((path) => path !== CANONICAL && PRIVATE_COPY.test(read(join(APP_ROOT, path))));

describe('date helpers have one home (TICKET-SOLID-11)', () => {
  it('finds no private MS_PER_DAY or UTC-midnight parse outside date-buckets.ts', () => {
    const offenders = filesWithPrivateCopies(sourceFilesUnder(APP_ROOT), (path) =>
      readFileSync(path, 'utf-8'),
    );

    expect(offenders).toEqual([]);
  });

  it('flags a copy anywhere else', () => {
    const scratch = {
      [join(APP_ROOT, 'core', 'a.ts')]: 'const MS_PER_DAY = 86_400_000;',
      [join(APP_ROOT, 'core', 'b.ts')]: 'new Date(`${iso}T00:00:00Z`)',
      [join(APP_ROOT, 'core', 'c.ts')]: "import { MS_PER_DAY } from '@/shared/utils';",
    };

    expect(filesWithPrivateCopies(Object.keys(scratch), (path) => scratch[path])).toEqual([
      join('core', 'a.ts'),
      join('core', 'b.ts'),
    ]);
  });
});
