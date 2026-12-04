import type { Octokit } from '@simbo/github-actions-octokit';

import { ISSUES_PER_PAGE } from './platform-check-constants.js';
import type { Issue } from './platform-check.types.js';

export type { Octokit } from '@simbo/github-actions-octokit';

/**
 * Identifies a repository on GitHub.
 */
export interface RepositoryRef {
  owner: string;
  repo: string;
}

/**
 * How to find the issue of the action.
 */
export interface IssueQuery {
  title: string;
  author: string;
  label: string;
}

/**
 * Finds the open issue of the action: an issue, not a pull request, with
 * exactly the title, created by the author, and with the label if one is set.
 * It stops listing at the first page with a match.
 *
 * @param octokit - The Octokit client.
 * @param repository - The repository.
 * @param query - The title, author, and optional label.
 * @returns The oldest matching issue, or `undefined` if there is none.
 */
export async function findOpenIssue(
  octokit: Octokit,
  repository: RepositoryRef,
  query: IssueQuery,
): Promise<Issue | undefined> {
  const isMatch = (issue: Issue): boolean =>
    issue.pull_request === undefined &&
    issue.title === query.title &&
    issue.user?.login.toLowerCase() === query.author.toLowerCase();
  const [match] = await octokit.paginate(
    octokit.rest.issues.listForRepo,
    {
      ...repository,
      state: 'open',
      creator: query.author,
      ...(query.label && { labels: query.label }),
      sort: 'created',
      direction: 'asc',
      per_page: ISSUES_PER_PAGE,
    },
    (response, done) => {
      const found = (response.data as Issue[]).find(issue => isMatch(issue));
      if (found) {
        done();
        return [found];
      }
      return [];
    },
  );
  return match;
}

/**
 * Creates an issue.
 *
 * @param octokit - The Octokit client.
 * @param repository - The repository.
 * @param params - The issue parameters.
 * @param params.title - The title.
 * @param params.body - The body.
 * @param params.label - A label, or an empty string for none.
 * @returns The created issue.
 */
export async function createIssue(
  octokit: Octokit,
  repository: RepositoryRef,
  params: { title: string; body: string; label: string },
): Promise<Issue> {
  const { data } = await octokit.rest.issues.create({
    ...repository,
    title: params.title,
    body: params.body,
    ...(params.label && { labels: [params.label] }),
  });
  return data;
}

/**
 * Replaces the body of an issue.
 *
 * @param octokit - The Octokit client.
 * @param repository - The repository.
 * @param issueNumber - The issue number.
 * @param body - The new body.
 */
export async function updateIssueBody(
  octokit: Octokit,
  repository: RepositoryRef,
  issueNumber: number,
  body: string,
): Promise<void> {
  await octokit.rest.issues.update({ ...repository, issue_number: issueNumber, body });
}

/**
 * Adds a comment to an issue.
 *
 * @param octokit - The Octokit client.
 * @param repository - The repository.
 * @param issueNumber - The issue number.
 * @param body - The comment.
 */
export async function addComment(
  octokit: Octokit,
  repository: RepositoryRef,
  issueNumber: number,
  body: string,
): Promise<void> {
  await octokit.rest.issues.createComment({ ...repository, issue_number: issueNumber, body });
}

/**
 * Closes an issue as completed.
 *
 * @param octokit - The Octokit client.
 * @param repository - The repository.
 * @param issueNumber - The issue number.
 */
export async function closeIssue(octokit: Octokit, repository: RepositoryRef, issueNumber: number): Promise<void> {
  await octokit.rest.issues.update({
    ...repository,
    issue_number: issueNumber,
    state: 'closed',
    state_reason: 'completed',
  });
}
