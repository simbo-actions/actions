import { ignoreNotFound, type Octokit } from '@simbo/github-actions-octokit';

import type { BotUser } from './github-app-bot-user.types.js';

export type { Octokit } from '@simbo/github-actions-octokit';

/**
 * Builds the Git identity of a bot user.
 *
 * @param id - The user ID.
 * @param login - The login, for example `my-app[bot]`.
 * @returns The bot user with name, email, and author.
 */
export function toBotUser(id: number, login: string): BotUser {
  const email = `${id}+${login}@users.noreply.github.com`;
  return { id, login, name: login, email, author: `${login} <${email}>` };
}

/**
 * Looks up the bot user of a GitHub App.
 *
 * @param octokit - The Octokit client.
 * @param appSlug - The app slug, without the `[bot]` suffix.
 * @returns The bot user.
 * @throws {Error} if no bot user exists for the app slug.
 */
export async function getBotUser(octokit: Octokit, appSlug: string): Promise<BotUser> {
  const login = `${appSlug}[bot]`;

  const response = await ignoreNotFound(octokit.rest.users.getByUsername({ username: login }));
  if (!response) {
    throw new Error(`No bot user found for the app slug "${appSlug}" (${login}).`);
  }
  const { data: user } = response;

  if (user.type !== 'Bot' || user.login.toLowerCase() !== login.toLowerCase()) {
    throw new Error(`The user "${user.login}" is not the bot user of the app "${appSlug}".`);
  }

  return toBotUser(user.id, user.login);
}
