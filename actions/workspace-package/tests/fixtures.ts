import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * A temporary directory that the tests use as the workspace of the runner.
 */
export interface Workspace {
  /**
   * The real path of the temporary directory.
   */
  dir: string;

  /**
   * Writes files below the directory; objects are written as JSON.
   *
   * @param files - The files, by path relative to the directory.
   */
  write: (files: Record<string, string | object>) => Promise<void>;

  /**
   * Removes the directory.
   */
  cleanup: () => Promise<void>;
}

/**
 * Creates an empty temporary directory with the given files.
 *
 * @param files - The files, by path relative to the directory.
 * @returns The workspace.
 */
export async function createWorkspace(files: Record<string, string | object> = {}): Promise<Workspace> {
  const tempDir = await mkdtemp(join(tmpdir(), 'workspace-package-'));
  const dir = await realpath(tempDir);
  const write: Workspace['write'] = async entries => {
    for (const [path, content] of Object.entries(entries)) {
      const file = join(dir, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, typeof content === 'string' ? content : `${JSON.stringify(content, null, 2)}\n`);
    }
  };
  await write(files);
  return { dir, write, cleanup: async () => rm(dir, { recursive: true, force: true }) };
}

/**
 * Builds the files of a pnpm monorepo with a private root package.
 *
 * @param workspaces - The manifests of the workspaces, by folder relative to the root.
 * @returns The files, by path.
 */
export function monorepoFiles(workspaces: Record<string, object>): Record<string, string | object> {
  const files: Record<string, string | object> = {
    'package.json': { name: 'root', private: true },
    'pnpm-workspace.yaml': "packages:\n  - 'packages/*'\n  - 'tools/*'\n",
  };
  for (const [dir, manifest] of Object.entries(workspaces)) {
    files[`${dir}/package.json`] = manifest;
  }
  return files;
}
