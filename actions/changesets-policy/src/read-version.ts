import { readPackageJson } from '@simbo/package-json';

/**
 * Reads the version of a package.
 *
 * @param dir - The package directory.
 * @returns The version, or `undefined` if the package has no `package.json`, because the pull request removed or moved it.
 * @throws {Error} if the `package.json` exists but cannot be read or parsed.
 */
export async function readVersion(dir: string): Promise<string | undefined> {
  try {
    return (await readPackageJson(dir)).version;
  } catch (error) {
    if (isMissingFile(error)) {
      return undefined;
    }
    throw error;
  }
}

/**
 * Checks whether reading a file failed because it does not exist.
 *
 * @param error - The error of `readPackageJson()`, which keeps the error of the file system as its cause.
 * @returns Whether the file or a directory of its path is missing.
 */
function isMissingFile(error: unknown): boolean {
  const code = error instanceof Error ? (error.cause as NodeJS.ErrnoException | undefined)?.code : undefined;
  return code === 'ENOENT' || code === 'ENOTDIR';
}
