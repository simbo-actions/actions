import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Creates a temporary directory.
 *
 * @returns The absolute path.
 */
export async function createTempDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'signed-commit-'));
}
