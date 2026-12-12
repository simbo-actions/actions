import type { Config, WorkspaceMetadata } from '@simbo/monorepo-packages-list-cli';
import { plural } from '@simbo/plural';

/**
 * The fields of a workspace that the list of actions in the organization
 * profile uses.
 */
export type ActionsListWorkspace = Pick<
  WorkspaceMetadata,
  'name' | 'version' | 'description' | 'title' | 'relativePath'
>;

/**
 * Whether a workspace is an action and belongs in the list.
 *
 * @param workspace - The workspace to check.
 * @returns `true` for a workspace in `actions/`.
 */
export function isAction(workspace: Pick<WorkspaceMetadata, 'relativePath'>): boolean {
  return workspace.relativePath.startsWith('actions/');
}

/**
 * The horizontal rule that separates the parts of the list.
 */
export const SEPARATOR = '\n\n---\n\n';

/**
 * The sentence with the number of actions above the list.
 *
 * @param count - The number of actions.
 * @returns The sentence, followed by a horizontal rule.
 */
export function formatCount(count: number): string {
  return `There ${plural(count, 'is', 'are', '%s')} currently ${plural(count, 'GitHub Action', undefined, '_**%d**_ %s')} in this organization.${SEPARATOR}`;
}

/**
 * The title of an action in the list.
 *
 * @param title - The first heading of the README of the action, as plain text.
 * @returns The title without the suffix "(GitHub Action)", which belongs in
 * the README only; the title as it is if nothing else would remain.
 */
export function formatTitle(title: string): string {
  return title.replace(/\s*\(GitHub Action\)$/, '') || title;
}

/**
 * The entry of an action in the list.
 *
 * @param workspace - The workspace of the action.
 * @returns The entry as Markdown.
 */
export function formatAction(workspace: ActionsListWorkspace): string {
  const { name, version, description } = workspace;
  const title = formatTitle(workspace.title);

  const repoName = `simbo-actions/${name}`;
  const repoUrl = `https://github.com/${repoName}`;

  const links: string[] = [
    `[Repository](${repoUrl})`,
    `[README.md](${repoUrl}/blob/main/README.md)`,
    `[CHANGELOG.md](${repoUrl}/blob/main/CHANGELOG.md)`,
    `[Releases](${repoUrl}/releases)`,
  ];

  return [
    `### ${title}`,
    `> ${description}`,
    `⚙️ **\`${repoName}@<SHA> # v${version}\`**`,
    `Latest Version: \`${version}\``,
    // No-break spaces around the bullet: Prettier wraps only after it, and
    // GitHub renders the links on one line.
    links.join('\u{A0}\u{A0}•\u{A0} '),
  ].join('\n\n');
}

/**
 * The options of `pnpm run actions-list` for the list of actions, without the
 * target file: horizontal rules after the sentence with the number of actions,
 * between the actions, and after the last one.
 */
export const actionsListOptions = {
  filterFn: isAction,
  before: workspaces => formatCount(workspaces.length),
  templateFn: formatAction,
  delimiter: SEPARATOR,
  after: workspaces => (workspaces.length > 0 ? SEPARATOR : ''),
} satisfies Omit<Exclude<Config, unknown[]>, 'targetFile'>;
