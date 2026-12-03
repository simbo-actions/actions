import { parseTag, ReleaseTagError, TagTemplateError } from '@simbo/release-tag';
import { describe, expect, it } from 'vitest';

import { toInputError } from './input-error.js';

const TAG_REF = { type: 'tag', name: 'v1.2.3' };

/**
 * Parses a tag and returns the message of the input error.
 *
 * @param format - The tag template.
 * @param tag - The tag.
 * @param ref - The ref the workflow runs for.
 * @returns The message.
 */
function messageOf(format: string, tag: string, ref = TAG_REF): string {
  try {
    parseTag(format, tag);
  } catch (error) {
    return (toInputError(error, tag, ref) as Error).message;
  }
  throw new Error(`"${tag}" did not fail.`);
}

describe('toInputError', () => {
  it.each(['{dir}{version}', '{foo}/v{version}', 'v{version'])('names "tag-format" for "%s"', format => {
    expect(messageOf(format, 'v1.2.3')).toMatch(/^Invalid input "tag-format": /);
  });

  it('keeps the error of the template as cause', () => {
    const cause = new TagTemplateError('The template is empty.', '', 'empty');
    expect((toInputError(cause, 'v1.2.3', TAG_REF) as Error).cause).toBe(cause);
  });

  it('explains an empty tag', () => {
    expect(messageOf('v{version}', ' ')).toBe(
      'Invalid input "tag": The tag is empty. Run the workflow for a tag, or pass one, for example "tag: v1.2.3".',
    );
  });

  it('explains how to accept a prerelease', () => {
    expect(messageOf('v{version}', 'v1.2.3-beta.1')).toBe(
      'Invalid input "tag": "v1.2.3-beta.1" has the prerelease version "1.2.3-beta.1", which is not allowed. Set "allow-prerelease: true" to accept it.',
    );
  });

  it('names the expected format for a tag that does not match', () => {
    expect(messageOf('{name}/v{version}', 'release-1')).toBe(
      'Invalid input "tag": "release-1" does not match the format "{name}/v{version}" (expected a tag like "name/v1.2.3").',
    );
  });

  it.each([
    ['an invalid version', 'v{version}', 'v1.2', 'not a SemVer 2.0.0 version'],
    ['an invalid part', '{dir}/v{version}', 'My_Pkg/v1.2.3', 'has the dir "My_Pkg"'],
    ['an ambiguous tag', '{dir}-v{version}', 'foo-v1.2.3-v2.0.0', 'can be split in 2 ways'],
    ['another ref', 'v{version}', 'refs/heads/main', 'is not a tag ref'],
    ['an invalid ref name', '{dir}/v{version}', 'a..b/v1.2.3', 'Invalid input "tag": '],
  ])('names "tag" for %s', (_case, format, tag, expected) => {
    const message = messageOf(format, tag);
    expect(message).toMatch(/^Invalid input "tag": /);
    expect(message).toContain(expected);
    expect(message).not.toContain('branch');
  });

  it('hints at the input "tag" if the workflow runs for a branch', () => {
    expect(messageOf('v{version}', 'main', { type: 'branch', name: 'main' })).toBe(
      'Invalid input "tag": "main" does not match the format "v{version}" (expected a tag like "v1.2.3"). The workflow runs for the branch "main", not a tag; pass the tag with the input "tag".',
    );
  });

  it('hints at the input "tag" for the full ref of the branch', () => {
    expect(messageOf('v{version}', 'refs/heads/main', { type: 'branch', name: 'main' })).toBe(
      'Invalid input "tag": "refs/heads/main" is not a tag ref; only "refs/tags/" refs are accepted. The workflow runs for the branch "main", not a tag; pass the tag with the input "tag".',
    );
  });

  it('gives no branch hint if the tag was passed explicitly', () => {
    expect(messageOf('v{version}', 'release', { type: 'branch', name: 'main' })).not.toContain('branch');
  });

  it('passes other errors through', () => {
    const error = new Error('unexpected');
    expect(toInputError(error, 'v1.2.3', TAG_REF)).toBe(error);
    expect(toInputError('text', 'v1.2.3', TAG_REF)).toBe('text');
  });

  it('keeps the error of the package as cause', () => {
    const cause = new ReleaseTagError('"x" does not match.', { reason: 'no-match', tag: 'x' });
    expect((toInputError(cause, 'x', TAG_REF) as Error).cause).toBe(cause);
  });
});
