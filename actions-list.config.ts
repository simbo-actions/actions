import { defineConfig, type WorkspaceMetadata } from '@simbo/monorepo-packages-list-cli';

import { formatAction, formatCount, isAction, SEPARATOR } from './tooling/src/actions-list.ts';

export default defineConfig([
  {
    targetFile: 'organization/profile/README.md',
    filterFn: isAction,
    before: (workspaces: WorkspaceMetadata[]): string => formatCount(workspaces.length),
    templateFn: formatAction,
    delimiter: SEPARATOR,
    after: SEPARATOR,
  },
]);
