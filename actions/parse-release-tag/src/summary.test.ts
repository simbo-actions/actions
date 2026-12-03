import { parseTag } from '@simbo/release-tag';
import { describe, expect, it, vi } from 'vitest';

import { toOutputs } from './outputs.js';
import { writeSummary } from './summary.js';

const summary = vi.hoisted(() => {
  const fake = { addHeading: vi.fn(), addRaw: vi.fn(), addTable: vi.fn(), write: vi.fn() };
  for (const method of [fake.addHeading, fake.addRaw, fake.addTable]) {
    method.mockImplementation(() => fake);
  }
  return fake;
});

vi.mock('@actions/core', () => ({ summary }));

const HEADER = [
  { data: 'Part', header: true },
  { data: 'Value', header: true },
];

describe('writeSummary', () => {
  it('shows the version and the package, and only the parts that are set', async () => {
    await writeSummary(toOutputs(parseTag('{name}/v{version}', '@scope/name/v1.2.3')));
    expect(summary.addHeading).toHaveBeenCalledWith('🏷️ Parse Release Tag', 2);
    expect(summary.addRaw).toHaveBeenCalledWith(
      '✅ <code>@scope/name/v1.2.3</code>: version 1.2.3 of <code>@scope/name</code>',
      true,
    );
    expect(summary.addTable).toHaveBeenCalledWith([
      HEADER,
      ['name', '<code>@scope/name</code>'],
      ['slug', '<code>name</code>'],
      ['version', '<code>1.2.3</code>'],
    ]);
    expect(summary.write).toHaveBeenCalled();
  });

  it('marks a prerelease and names the folder if there is no name', async () => {
    await writeSummary(toOutputs(parseTag('{dir}@{version}', 'my_pkg@1.2.3-rc.1+b.2', { allowPrerelease: true })));
    expect(summary.addRaw).toHaveBeenCalledWith(
      '✅ <code>my_pkg@1.2.3-rc.1+b.2</code>: prerelease 1.2.3-rc.1+b.2 of <code>my_pkg</code>',
      true,
    );
    expect(summary.addTable).toHaveBeenCalledWith([
      HEADER,
      ['dir', '<code>my_pkg</code>'],
      ['version', '<code>1.2.3-rc.1+b.2</code>'],
      ['prerelease', '<code>rc.1</code>'],
      ['build', '<code>b.2</code>'],
    ]);
  });

  it('shows a tag without package and escapes the values', async () => {
    const outputs = { ...toOutputs(parseTag('v{version}', 'v1.2.3')), tag: '<v1.2.3>' };
    await writeSummary(outputs);
    expect(summary.addRaw).toHaveBeenCalledWith('✅ <code>&lt;v1.2.3&gt;</code>: version 1.2.3', true);
  });
});
