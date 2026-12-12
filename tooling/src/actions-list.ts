/**
 * The fields of a workspace that the list of actions in the organization
 * profile uses; a subset of `WorkspaceMetadata` of
 * `@simbo/monorepo-packages-list-cli`.
 */
export interface ActionsListWorkspace {
  name: string;
  version: string;
  description: string;
  title: string;
  relativePath: string;
}

/**
 * Whether a workspace is an action and belongs in the list.
 *
 * @param workspace - The workspace to check.
 * @returns `true` for a workspace in `actions/`.
 */
export function isAction(workspace: Pick<ActionsListWorkspace, 'relativePath'>): boolean {
  return workspace.relativePath.startsWith('actions/');
}

/**
 * The sentence with the number of actions above the list.
 *
 * @param count - The number of actions.
 * @returns The sentence, followed by an empty line.
 */
export function formatCount(count: number): string {
  return `There ${count === 1 ? 'is' : 'are'} currently _**${count}**_ GitHub Action${count === 1 ? '' : 's'} in this organization.\n\n`;
}

/**
 * The title of an action in the list.
 *
 * @param title - The first heading of the README of the action, as plain text
 * or with Markdown formatting.
 * @returns The title without the suffix "(GitHub Action)", which belongs in
 * the README only.
 */
export function formatTitle(title: string): string {
  return title.replace(/\s*_?\(GitHub Action\)_?$/, '');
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
    `- ### **${title}**`,
    `  > ${description}`,
    `  ⚙️ **\`${repoName}@<SHA> # v${version}\`**`,
    `  Latest Version: \`${version}\``,
    // No-break spaces around the bullet: Prettier wraps only after it, and
    // GitHub renders the links on one line.
    `  ${links.join('\u{A0}\u{A0}•\u{A0} ')}`,
  ].join('\n\n');
}
