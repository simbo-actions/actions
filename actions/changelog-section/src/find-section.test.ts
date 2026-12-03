import { ChangelogSectionError, getChangelogSection } from '@simbo/changelog-utils';
import { describe, expect, it, vi } from 'vitest';

import type { ParsedActionInputs } from './changelog-section.types.js';
import { findSection } from './find-section.js';

vi.mock('@simbo/changelog-utils', async importOriginal => {
  const original = await importOriginal<typeof import('@simbo/changelog-utils')>();
  return { ...original, getChangelogSection: vi.fn(original.getChangelogSection) };
});

const CHANGELOG = [
  '# my-package',
  '',
  '## [Unreleased]',
  '',
  '## [1.2.3] - 2026-01-01',
  '',
  '### Fixed',
  '',
  '- Fix a bug.',
  '',
  '## v1.0.0',
  '',
  '- First release.',
  '',
  '[1.2.3]: https://example.com/compare/v1.0.0...v1.2.3',
  '',
].join('\n');

/**
 * Creates action inputs for a version.
 *
 * @param version - The version.
 * @param headingLevel - The heading level.
 * @returns The inputs.
 */
function inputs(version: string, headingLevel: ParsedActionInputs['headingLevel'] = 'auto'): ParsedActionInputs {
  return { version, file: 'CHANGELOG.md', headingLevel };
}

/**
 * Returns the error a call throws.
 *
 * @param call - The call.
 * @returns The thrown error.
 */
function thrown(call: () => unknown): Error {
  try {
    call();
  } catch (error) {
    return error as Error;
  }
  throw new Error('Expected the call to throw.');
}

describe('findSection', () => {
  it('returns the section of the version', () => {
    expect(findSection(CHANGELOG, inputs('1.2.3'))).toEqual({
      heading: '[1.2.3] - 2026-01-01',
      level: 2,
      version: '1.2.3',
      body: '### Fixed\n\n- Fix a bug.',
      line: 5,
    });
  });

  it('ignores a leading "v" and leaves out the trailing link definitions', () => {
    expect(findSection(CHANGELOG, inputs('1.0.0'))).toMatchObject({ version: 'v1.0.0', body: '- First release.' });
  });

  it('passes the heading level and names it if the section is missing', () => {
    expect(() => findSection(CHANGELOG, inputs('1.2.3', 3))).toThrow(
      'CHANGELOG.md has no section for version 1.2.3 at heading level 3. Add a heading like "### 1.2.3" with the release notes, or change "heading-level".',
    );
  });

  it('fails for a missing section, with the error of the package as cause', () => {
    const error = thrown(() => findSection(CHANGELOG, inputs('2.0.0')));
    expect(error.message).toBe(
      'CHANGELOG.md has no section for version 2.0.0. Add a heading like "## 2.0.0" with the release notes.',
    );
    expect(error.cause).toBeInstanceOf(ChangelogSectionError);
    expect((error.cause as ChangelogSectionError).reason).toBe('missing');
  });

  it('fails for an empty section', () => {
    expect(() => findSection(CHANGELOG, inputs('Unreleased'))).toThrow(
      'The section for version Unreleased in CHANGELOG.md (line 3) is empty. Add the release notes below the heading.',
    );
  });

  it('fails for several sections', () => {
    const changelog = '## 1.2.3\n\n- One.\n\n## v1.2.3\n\n- Two.\n';
    expect(() => findSection(changelog, inputs('1.2.3'))).toThrow(
      'CHANGELOG.md has several sections for version 1.2.3 (lines 1, 5). Remove the duplicate, or set "heading-level".',
    );
  });

  it('ignores a commented out section', () => {
    const changelog = '<!--\n## 1.2.3\n\n- Draft.\n-->\n\n## 1.2.3\n\n- Released.\n';
    expect(findSection(changelog, inputs('1.2.3'))).toMatchObject({ body: '- Released.', line: 7 });
  });

  it('fails for an invalid version', () => {
    expect(() => findSection(CHANGELOG, inputs('not a version'))).toThrow(
      'Invalid input "version": "not a version" is not a version (expected for example "1.2.3", "v1.2.3", or "Unreleased").',
    );
  });

  it('keeps the message of the package for an unknown reason', () => {
    const cause = new ChangelogSectionError('The changelog cannot be parsed.', {
      reason: 'unparsable' as ChangelogSectionError['reason'],
      version: '1.2.3',
    });
    vi.mocked(getChangelogSection).mockImplementationOnce(() => {
      throw cause;
    });
    const error = thrown(() => findSection(CHANGELOG, inputs('1.2.3')));
    expect(error.message).toBe('CHANGELOG.md: The changelog cannot be parsed.');
    expect(error.cause).toBe(cause);
  });

  it('passes on other errors unchanged', () => {
    const error = new TypeError('Unexpected');
    vi.mocked(getChangelogSection).mockImplementationOnce(() => {
      throw error;
    });
    expect(thrown(() => findSection(CHANGELOG, inputs('1.2.3')))).toBe(error);
  });
});
