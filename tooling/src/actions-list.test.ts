import type { WorkspaceMetadata } from '@simbo/monorepo-packages-list-cli';
import { describe, expect, it } from 'vitest';

import { actionsListOptions, formatAction, formatCount, formatTitle, isAction, SEPARATOR } from './actions-list.ts';

describe('isAction', () => {
  it('accepts a workspace in actions/', () => {
    expect(isAction({ relativePath: 'actions/signed-commit' })).toBe(true);
  });

  it('rejects other workspaces', () => {
    expect(isAction({ relativePath: 'changelog' })).toBe(false);
    expect(isAction({ relativePath: 'tooling' })).toBe(false);
  });
});

describe('formatCount', () => {
  it('uses the singular for one action', () => {
    expect(formatCount(1)).toBe('There is currently _**1**_ GitHub Action in this organization.\n\n---\n\n');
  });

  it('uses the plural for other counts', () => {
    expect(formatCount(0)).toBe('There are currently _**0**_ GitHub Actions in this organization.\n\n---\n\n');
    expect(formatCount(11)).toBe('There are currently _**11**_ GitHub Actions in this organization.\n\n---\n\n');
  });
});

describe('formatTitle', () => {
  it('removes the suffix', () => {
    expect(formatTitle('Signed Commit (GitHub Action)')).toBe('Signed Commit');
  });

  it('keeps a title that is only the suffix', () => {
    expect(formatTitle('(GitHub Action)')).toBe('(GitHub Action)');
  });

  it('keeps a title without the suffix', () => {
    expect(formatTitle('Signed Commit')).toBe('Signed Commit');
  });

  it('keeps the words "GitHub Action" elsewhere in the title', () => {
    expect(formatTitle('GitHub Action (GitHub Action) Helper')).toBe('GitHub Action (GitHub Action) Helper');
  });
});

describe('formatAction', () => {
  it('renders the entry of an action', () => {
    const entry = formatAction({
      name: 'signed-commit',
      version: '2.0.15',
      description: 'A GitHub Action to commit signed.',
      title: 'Signed Commit (GitHub Action)',
      relativePath: 'actions/signed-commit',
    });
    const repoUrl = 'https://github.com/simbo-actions/signed-commit';

    expect(entry).toBe(
      [
        '### Signed Commit',
        '> A GitHub Action to commit signed.',
        '⚙️ **`simbo-actions/signed-commit@<SHA> # v2.0.15`**',
        'Latest Version: `2.0.15`',
        `[Repository](${repoUrl})\u{A0}\u{A0}•\u{A0} [README.md](${repoUrl}/blob/main/README.md)\u{A0}\u{A0}•\u{A0} [CHANGELOG.md](${repoUrl}/blob/main/CHANGELOG.md)\u{A0}\u{A0}•\u{A0} [Releases](${repoUrl}/releases)`,
      ].join('\n\n'),
    );
  });
});

describe('actionsListOptions', () => {
  const workspaces = [{ relativePath: 'actions/signed-commit' }] as WorkspaceMetadata[];

  it('separates the actions with horizontal rules', () => {
    expect(actionsListOptions.before(workspaces)).toBe(formatCount(1));
    expect(actionsListOptions.delimiter).toBe(SEPARATOR);
    expect(actionsListOptions.after(workspaces)).toBe(SEPARATOR);
  });

  it('adds no second rule without actions', () => {
    expect(actionsListOptions.before([])).toBe(formatCount(0));
    expect(actionsListOptions.after([])).toBe('');
  });
});
