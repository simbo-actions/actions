import { readFile } from 'node:fs/promises';

/**
 * Error codes of `readFile` for a path that is missing or not a file.
 */
const NOT_A_FILE_CODES = new Set(['ENOENT', 'EISDIR', 'ENOTDIR']);

/**
 * Reads a changelog as UTF-8.
 *
 * Invalid UTF-8 fails instead of being replaced, so that release notes never
 * contain replacement characters.
 *
 * @param file - The path of the changelog.
 * @returns The text of the changelog.
 * @throws {Error} if the file does not exist, is not a file, cannot be read, or is not valid UTF-8.
 */
export async function readChangelog(file: string): Promise<string> {
  let content: Buffer;
  try {
    content = await readFile(file);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code ?? '';
    if (NOT_A_FILE_CODES.has(code)) {
      throw new Error(`Cannot read "file": ${file} does not exist or is not a file.`, { cause: error });
    }
    throw new Error(`Cannot read "file": ${file}.`, { cause: error });
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(content);
  } catch (error) {
    throw new Error(`Cannot read "file": ${file} is not valid UTF-8.`, { cause: error });
  }
}
