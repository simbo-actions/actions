/**
 * The fields of a test package.
 */
export interface TestPackage {
  name: string;
  version?: string;
  private?: boolean;
}

/**
 * Builds the files of a package: a manifest with the fields that
 * `@simbo/monorepo-utils` requires, and a README with a title.
 *
 * @param dir - The folder of the package, relative to the repository, or `.`.
 * @param pkg - The fields of the package.
 * @returns The files, by path.
 */
export function packageFiles(dir: string, pkg: TestPackage): Record<string, string> {
  const prefix = dir === '.' ? '' : `${dir}/`;
  return {
    [`${prefix}package.json`]: `${JSON.stringify({ description: `The package ${pkg.name}.`, ...pkg }, null, 2)}\n`,
    [`${prefix}README.md`]: `# ${pkg.name}\n`,
  };
}

/**
 * Builds the files of a pnpm monorepo with a private root package.
 *
 * @param workspaces - The workspaces, by folder relative to the repository.
 * @param root - The fields of the root package.
 * @returns The files, by path.
 */
export function monorepoFiles(workspaces: Record<string, TestPackage>, root?: TestPackage): Record<string, string> {
  const files: Record<string, string> = {
    'pnpm-workspace.yaml': "packages:\n  - 'packages/*'\n",
    ...packageFiles('.', root ?? { name: 'root', private: true }),
  };
  for (const [dir, pkg] of Object.entries(workspaces)) {
    Object.assign(files, packageFiles(dir, pkg));
  }
  return files;
}
