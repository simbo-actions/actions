import { isAbsolute, relative } from 'node:path';

import {
  formatLibs,
  formatTarget,
  groupFindings,
  type DataPackage,
  type Finding,
  type PlatformCheckResult,
  type PresetOption,
} from '@simbo/platform-check';
import { plural } from '@simbo/plural';

/**
 * Escapes text for Markdown that GitHub renders: HTML special characters and
 * the pipes of table cells.
 *
 * @param value - The text.
 * @returns The escaped text.
 */
export function escapeMarkdown(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('|', '\\|');
}

/**
 * Formats free text for Markdown: escapes it, and sets words that start with
 * `@`, such as scoped package names, as code spans, so that GitHub does not
 * render them as mentions of users or teams.
 *
 * @param value - The text.
 * @returns The formatted text.
 */
export function formatText(value: string): string {
  return value
    .split(/(@[\w-]+(?:[./][\w-]+)*)/)
    .map((part, index) => (index % 2 === 1 ? codeSpan(part) : escapeMarkdown(part)))
    .join('');
}

/**
 * Formats text as a Markdown code span, also if it contains backticks.
 *
 * @param value - The text.
 * @returns The code span.
 */
export function codeSpan(value: string): string {
  const longestRun = Math.max(0, ...[...value.matchAll(/`+/g)].map(([run]) => run.length));
  const fence = '`'.repeat(longestRun + 1);
  const padding = longestRun > 0 ? ' ' : '';
  return `${fence}${padding}${value}${padding}${fence}`;
}

/**
 * Formats a row of a Markdown table.
 *
 * @param cells - The cells, already escaped.
 * @returns The row.
 */
function tableRow(cells: string[]): string {
  return `| ${cells.join(' | ')} |`;
}

/**
 * Formats the expected targets per environment as a Markdown table.
 *
 * @param result - The result of the check.
 * @returns The table lines, or none if no environment was checked.
 */
function formatTargets(result: PlatformCheckResult): string[] {
  const rows = Object.entries(result.expected).map(([platform, targets]) =>
    tableRow([
      escapeMarkdown(platform),
      formatTarget(targets.target),
      escapeMarkdown(formatLibs(targets.libs, result.typescript.esLibs)),
      targets.resolveJsonModule ? 'yes' : 'no',
    ]),
  );
  return rows.length === 0
    ? []
    : [tableRow(['Environment', 'Target', 'Lib', 'JSON modules']), tableRow(['---', '---', '---', '---']), ...rows];
}

/**
 * Formats a data package as a row of a Markdown table.
 *
 * @param data - The version information.
 * @returns The row.
 */
function formatDataRow(data: DataPackage): string {
  return tableRow([
    codeSpan(data.name),
    escapeMarkdown(data.installed),
    escapeMarkdown(data.latestInRange),
    escapeMarkdown(data.latest),
    `${codeSpan(data.range)} of ${codeSpan(data.dependent)}`,
  ]);
}

/**
 * Formats the data packages as a Markdown table.
 *
 * @param data - The data packages.
 * @returns The table lines, or none if there are no data packages.
 */
function formatData(data: DataPackage[]): string[] {
  if (data.length === 0) {
    return [];
  }
  return [
    tableRow(['Data', 'Installed', 'Latest in range', 'Latest', 'Required as']),
    tableRow(['---', '---', '---', '---', '---']),
    ...data.map(entry => formatDataRow(entry)),
  ];
}

/**
 * Formats a path for the report: relative to the root if it is inside it.
 *
 * @param path - The absolute path.
 * @param root - The absolute root of the check.
 * @returns The path.
 */
function displayPath(path: string, root: string): string {
  const relativePath = relative(root, path);
  return relativePath === '' || relativePath.startsWith('..') || isAbsolute(relativePath) ? path : relativePath;
}

/**
 * Formats the default presets that were not checked.
 *
 * @param presets - The skipped presets.
 * @returns The lines, or none if no preset was skipped.
 */
function formatSkippedPresets(presets: PresetOption[]): string[] {
  if (presets.length === 0) {
    return [];
  }
  const list = presets.map(({ config, platform }) => `${codeSpan(config)} (${escapeMarkdown(platform)})`).join(', ');
  return [`**Skipped presets:** ${list}; neither the root nor a workspace resolves them.`];
}

/**
 * Formats the findings as a Markdown list, grouped by message.
 *
 * @param findings - The findings.
 * @returns The lines.
 */
function formatFindings(findings: Finding[]): string[] {
  if (findings.length === 0) {
    return ['**Everything is current.**'];
  }
  return [
    `**${plural(findings.length, 'finding')}:**`,
    '',
    ...groupFindings(findings).flatMap(({ change, message, subjects }) => [
      `- **${change}** ${formatText(message)}`,
      ...subjects.map(subject => `  - ${codeSpan(subject)}`),
    ]),
  ];
}

/**
 * Formats the result of a platform check as a Markdown report.
 *
 * @param result - The result.
 * @param root - The absolute root of the check.
 * @returns The report.
 */
export function formatReport(result: PlatformCheckResult, root: string): string {
  const { node, typescript } = result;
  const nodeLine = [
    `maintained ${node.maintained.join(', ')}`,
    ...(node.dropped.length > 0 ? [`dropped ${node.dropped.join(', ')}`] : []),
    `Active LTS ${node.activeLts ?? 'none'}`,
    `lowest supported ${node.lowestVersion ?? 'unknown'}`,
  ].join(' · ');
  const sections = [
    [
      `**Node.js:** ${escapeMarkdown(nodeLine)}  `,
      `**TypeScript:** ${escapeMarkdown(typescript.version)} from ${codeSpan(displayPath(typescript.path, root))}`,
    ],
    formatTargets(result),
    formatSkippedPresets(result.skippedPresets),
    formatData(result.data),
    formatFindings(result.findings),
  ].filter(lines => lines.length > 0);
  return sections.map(lines => lines.join('\n')).join('\n\n');
}
