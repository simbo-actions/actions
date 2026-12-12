import { defineConfig } from '@simbo/monorepo-packages-list-cli';

import { actionsListOptions } from './tooling/src/actions-list.ts';

export default defineConfig([{ targetFile: 'organization/profile/README.md', ...actionsListOptions }]);
