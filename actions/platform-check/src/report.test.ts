import type { PlatformCheckResult } from '@simbo/platform-check';
import { describe, expect, it } from 'vitest';

import { codeSpan, escapeMarkdown, formatReport, formatText } from './report.js';

const result: PlatformCheckResult = {
  date: '2026-12-02',
  node: { maintained: [22, 24], activeLts: 24, dropped: [], lowestVersion: '22.12.0' },
  typescript: {
    version: '6.0.3',
    path: '/repo/node_modules/typescript',
    esLibs: ['es2022.array', 'es2023.array', 'es2024.object', 'es2024.promise'],
  },
  expected: {
    node: { libs: ['es2022.array', 'es2023.array', 'es2024.promise'], target: 2023, resolveJsonModule: true },
  },
  data: [
    {
      name: 'web-features',
      dependent: '@simbo/platform-check',
      range: '^3.48.0',
      installed: '3.48.0',
      published: '2026-11-01T00:00:00.000Z',
      latestInRange: '3.49.0',
      latest: '3.49.0',
      latestPublished: '2026-11-20T00:00:00.000Z',
    },
  ],
  skippedPresets: [],
  findings: [],
};

describe('escapeMarkdown', () => {
  it('escapes HTML special characters and pipes', () => {
    expect(escapeMarkdown('a <b> & c | d')).toBe('a &lt;b&gt; &amp; c \\| d');
  });
});

describe('codeSpan', () => {
  it('wraps text in backticks', () => {
    expect(codeSpan('tsconfig.json')).toBe('`tsconfig.json`');
  });

  it('uses a longer fence for text with backticks', () => {
    expect(codeSpan('a `b` c')).toBe('`` a `b` c ``');
  });
});

describe('formatText', () => {
  it('sets words with @ as code spans and escapes the rest', () => {
    expect(formatText('@types/node ^24 does not follow <22> for @mdn/browser-compat-data.')).toBe(
      '`@types/node` ^24 does not follow &lt;22&gt; for `@mdn/browser-compat-data`.',
    );
  });

  it('leaves text without @ as escaped text', () => {
    expect(formatText('a | b')).toBe('a \\| b');
  });
});

describe('formatReport', () => {
  it('reports a current repository', () => {
    expect(formatReport(result, '/repo')).toBe(
      [
        '**Node.js:** maintained 22, 24 · Active LTS 24 · lowest supported 22.12.0  ',
        '**TypeScript:** 6.0.3 from `node_modules/typescript`',
        '',
        '| Environment | Target | Lib | JSON modules |',
        '| --- | --- | --- | --- |',
        '| node | ES2023 | ES2023 + es2024.promise | yes |',
        '',
        '| Data | Installed | Latest in range | Latest | Required as |',
        '| --- | --- | --- | --- | --- |',
        '| `web-features` | 3.48.0 | 3.49.0 | 3.49.0 | `^3.48.0` of `@simbo/platform-check` |',
        '',
        '**Everything is current.**',
      ].join('\n'),
    );
  });

  it('reports findings grouped by message', () => {
    const report = formatReport(
      {
        ...result,
        findings: [
          { check: 'lib', change: 'raise', message: 'Raise lib to <ES2024>', subject: 'a/tsconfig.json' },
          { check: 'lib', change: 'raise', message: 'Raise lib to <ES2024>', subject: 'b/tsconfig.json' },
        ],
      },
      '/repo',
    );

    expect(report).toContain(
      [
        '**2 findings:**',
        '',
        '- **raise** Raise lib to &lt;ES2024&gt;',
        '  - `a/tsconfig.json`',
        '  - `b/tsconfig.json`',
      ].join('\n'),
    );
  });

  it('counts a single finding', () => {
    const report = formatReport(
      {
        ...result,
        findings: [{ check: 'nvmrc', change: 'update', message: 'Update .nvmrc', subject: '.nvmrc' }],
      },
      '/repo',
    );

    expect(report).toContain('**1 finding:**');
  });

  it('shows dropped lines and unknown values, and leaves out empty tables', () => {
    const report = formatReport(
      {
        ...result,
        node: { maintained: [20, 22, 24], activeLts: undefined, dropped: [20], lowestVersion: undefined },
        expected: {},
        data: [],
      },
      '/repo',
    );

    expect(report).toBe(
      [
        '**Node.js:** maintained 20, 22, 24 · dropped 20 · Active LTS none · lowest supported unknown  ',
        '**TypeScript:** 6.0.3 from `node_modules/typescript`',
        '',
        '**Everything is current.**',
      ].join('\n'),
    );
  });

  it('reports a target without JSON modules', () => {
    const report = formatReport(
      {
        ...result,
        expected: { browser: { libs: [], target: 2022, resolveJsonModule: false } },
      },
      '/repo',
    );

    expect(report).toContain('| browser | ES2022 |  | no |');
  });

  it('shows a TypeScript outside the root with its absolute path', () => {
    const report = formatReport(
      { ...result, typescript: { ...result.typescript, path: '/elsewhere/typescript' } },
      '/repo',
    );

    expect(report).toContain('**TypeScript:** 6.0.3 from `/elsewhere/typescript`');
  });

  it('lists skipped presets', () => {
    const report = formatReport(
      {
        ...result,
        skippedPresets: [
          { config: '@simbo/tsconfig/browser', platform: 'browser' },
          { config: '@simbo/tsconfig/universal', platform: 'universal' },
        ],
      },
      '/repo',
    );

    expect(report).toContain(
      '**Skipped presets:** `@simbo/tsconfig/browser` (browser), `@simbo/tsconfig/universal` (universal); neither the root nor a workspace resolves them.',
    );
  });
});
