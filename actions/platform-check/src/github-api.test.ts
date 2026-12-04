import { describe, expect, it, vi } from 'vitest';

import { addComment, closeIssue, createIssue, findOpenIssue, updateIssueBody, type Octokit } from './github-api.js';
import type { Issue } from './platform-check.types.js';

const repository = { owner: 'owner', repo: 'repo' };
const query = { title: 'Platform check findings', author: 'github-actions[bot]', label: '' };

/**
 * Creates an issue as returned by the GitHub API.
 *
 * @param number - The issue number.
 * @param overrides - Fields to change.
 * @returns The issue.
 */
function issue(number: number, overrides: Partial<Issue> = {}): Issue {
  return {
    number,
    title: 'Platform check findings',
    html_url: `https://issue/${number}`,
    user: { login: 'github-actions[bot]' },
    ...overrides,
  };
}

/**
 * Creates a fake Octokit client.
 *
 * @param pages - The pages that `paginate` lists, as one page or several.
 * @returns The fake client and its mocked methods.
 */
function fakeOctokit(pages: Issue[] | Issue[][] = []): {
  octokit: Octokit;
  paginate: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  createComment: ReturnType<typeof vi.fn>;
  listed: Issue[][];
} {
  const listed: Issue[][] = [];
  const pageList = (pages.length > 0 && Array.isArray(pages[0]) ? pages : [pages]) as Issue[][];
  const paginate = vi.fn(
    async (_route: unknown, _params: unknown, map: (response: { data: Issue[] }, done: () => void) => Issue[]) => {
      const results: Issue[] = [];
      for (const data of pageList) {
        const state = { stop: false };
        listed.push(data);
        results.push(
          ...map({ data }, () => {
            state.stop = true;
          }),
        );
        if (state.stop) {
          break;
        }
      }
      return results;
    },
  );
  const create = vi.fn().mockResolvedValue({ data: issue(7) });
  const update = vi.fn();
  const createComment = vi.fn();
  const octokit = {
    paginate,
    rest: { issues: { listForRepo: vi.fn(), create, update, createComment } },
  } as unknown as Octokit;
  return { octokit, paginate, create, update, createComment, listed };
}

describe('findOpenIssue', () => {
  it('lists the open issues of the author, oldest first', async () => {
    const { octokit, paginate } = fakeOctokit();

    await findOpenIssue(octokit, repository, query);

    expect(paginate).toHaveBeenCalledWith(
      octokit.rest.issues.listForRepo,
      {
        ...repository,
        state: 'open',
        creator: 'github-actions[bot]',
        sort: 'created',
        direction: 'asc',
        per_page: 100,
      },
      expect.any(Function),
    );
  });

  it('filters by the label if one is set', async () => {
    const { octokit, paginate } = fakeOctokit();

    await findOpenIssue(octokit, repository, { ...query, label: 'maintenance' });

    expect(paginate).toHaveBeenCalledWith(
      octokit.rest.issues.listForRepo,
      expect.objectContaining({ labels: 'maintenance' }),
      expect.any(Function),
    );
  });

  it('returns the first issue with exactly the title and author', async () => {
    const { octokit } = fakeOctokit([
      issue(1, { pull_request: {} }),
      issue(2, { title: 'Platform check findings (old)' }),
      issue(3, { user: { login: 'someone' } }),
      issue(4, { user: null }),
      issue(5, { user: { login: 'GitHub-Actions[bot]' } }),
      issue(6),
    ]);

    expect((await findOpenIssue(octokit, repository, query))?.number).toBe(5);
  });

  it('stops listing at the first page with a match', async () => {
    const { octokit, listed } = fakeOctokit([[issue(1, { title: 'Other' })], [issue(2), issue(3)], [issue(4)]]);

    expect((await findOpenIssue(octokit, repository, query))?.number).toBe(2);
    expect(listed).toHaveLength(2);
  });

  it('returns undefined without a matching issue', async () => {
    const { octokit } = fakeOctokit([issue(1, { title: 'Other' })]);

    expect(await findOpenIssue(octokit, repository, query)).toBeUndefined();
  });
});

describe('createIssue', () => {
  it('creates an issue without a label', async () => {
    const { octokit, create } = fakeOctokit();

    expect(await createIssue(octokit, repository, { title: 'Title', body: 'Body', label: '' })).toEqual(issue(7));
    expect(create).toHaveBeenCalledWith({ ...repository, title: 'Title', body: 'Body' });
  });

  it('creates an issue with a label', async () => {
    const { octokit, create } = fakeOctokit();

    await createIssue(octokit, repository, { title: 'Title', body: 'Body', label: 'maintenance' });

    expect(create).toHaveBeenCalledWith({ ...repository, title: 'Title', body: 'Body', labels: ['maintenance'] });
  });
});

describe('updateIssueBody', () => {
  it('replaces the body', async () => {
    const { octokit, update } = fakeOctokit();

    await updateIssueBody(octokit, repository, 7, 'Body');

    expect(update).toHaveBeenCalledWith({ ...repository, issue_number: 7, body: 'Body' });
  });
});

describe('addComment', () => {
  it('adds a comment', async () => {
    const { octokit, createComment } = fakeOctokit();

    await addComment(octokit, repository, 7, 'Comment');

    expect(createComment).toHaveBeenCalledWith({ ...repository, issue_number: 7, body: 'Comment' });
  });
});

describe('closeIssue', () => {
  it('closes the issue as completed', async () => {
    const { octokit, update } = fakeOctokit();

    await closeIssue(octokit, repository, 7);

    expect(update).toHaveBeenCalledWith({
      ...repository,
      issue_number: 7,
      state: 'closed',
      state_reason: 'completed',
    });
  });
});
