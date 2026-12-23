import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runDeploymentContractConformance } from '@agent-tool-platform/testkit/deployment';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const declaration = JSON.parse(
  await readFile(join(repositoryRoot, 'capability-profiles.json'), 'utf8'),
);
const result = runDeploymentContractConformance({ declaration });

process.stdout.write(
  `Deployment contract conformance passed with Agent Tool Platform 0.5.1 ` +
    `(${result.checks.length} checks).\n`,
);
