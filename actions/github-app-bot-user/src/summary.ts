import { summary } from '@actions/core';
import { code, escapeHtml, statusLine } from '@simbo/github-actions-report';

import type { BotUser } from './github-app-bot-user.types.js';

/**
 * Writes the bot user and its Git identity to the job summary.
 *
 * @param botUser - The bot user.
 * @param serverUrl - The URL of the GitHub server, for the profile link.
 */
export async function writeSummary(botUser: BotUser, serverUrl: string): Promise<void> {
  const appUrl = `${serverUrl}/apps/${botUser.login.replace(/\[bot\]$/, '')}`;
  await summary
    .addHeading('🤖 GitHub App Bot User', 2)
    .addRaw(
      statusLine('success', `<a href="${escapeHtml(appUrl)}">${code(botUser.login)}</a> (ID ${botUser.id})`),
      true,
    )
    .addRaw(`Git author: ${code(botUser.author)}`, true)
    .write();
}
