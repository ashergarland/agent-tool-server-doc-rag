import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  NpmArtifactMaterializationError,
  materializeNpmLocalArtifact,
  verifyNpmLocalArtifact,
} from '@agent-tool-platform/runtime/artifacts';
import { runNpmLocalArtifactConformance } from '@agent-tool-platform/testkit/local-artifact';

const repositoryRoot = fileURLToPath(new URL('../', import.meta.url));
const npmCli = process.env['npm_execpath'];
const installLifecycleScripts = [
  'preinstall',
  'install',
  'postinstall',
  'preprepare',
  'prepare',
  'postprepare',
];

const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const runNpm = (args, cwd = repositoryRoot) => {
  assert(npmCli, 'artifact:conformance must be invoked through npm');
  const result = spawnSync(process.execPath, [npmCli, ...args], {
    cwd,
    env: { ...process.env, npm_config_update_notifier: 'false' },
    encoding: 'utf8',
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`npm ${args.join(' ')} failed:\n${result.stdout}${result.stderr}`);
  }
  return result.stdout;
};

const pack = (cwd, destination) => {
  const packed = JSON.parse(
    runNpm(['pack', '--ignore-scripts', '--json', '--pack-destination', destination], cwd),
  );
  assert(Array.isArray(packed) && packed.length === 1, 'npm pack returned no single candidate');
  return { ...packed[0], path: join(destination, packed[0].filename) };
};

const rejectsWith = async (label, code, operation) => {
  try {
    await operation();
  } catch (error) {
    assert(
      error instanceof NpmArtifactMaterializationError && error.code === code,
      `${label}: expected ${code}, received ${error instanceof Error ? error.message : String(error)}`,
    );
    return;
  }
  throw new Error(`${label}: expected ${code}, but the operation succeeded`);
};

const main = async () => {
  const manifest = JSON.parse(await readFile(join(repositoryRoot, 'package.json'), 'utf8'));
  const bins = Object.entries(manifest.bin ?? {});
  assert(bins.length === 1, 'Local artifact conformance expects exactly one public executable');
  const [binName, binTarget] = bins[0];
  const declaredInstallScripts = installLifecycleScripts.filter(
    (name) => manifest.scripts?.[name] !== undefined,
  );
  assert(
    declaredInstallScripts.length === 0,
    `The package must not declare install-time scripts: ${declaredInstallScripts.join(', ')}`,
  );

  const temporaryRoot = await realpath(await mkdtemp(join(tmpdir(), 'doc-rag-local-artifact-')));
  try {
    const outside = relative(repositoryRoot, temporaryRoot);
    assert(
      outside.startsWith('..') || isAbsolute(outside),
      'The artifact consumer must be outside the source checkout',
    );

    runNpm(['run', 'build']);
    const packDirectory = join(temporaryRoot, 'pack');
    await mkdir(packDirectory);
    const candidate = pack(repositoryRoot, packDirectory);
    assert(candidate.name === manifest.name, `npm pack selected ${String(candidate.name)}`);
    const packedFiles = candidate.files.map((file) => file.path);
    assert(packedFiles.includes(binTarget), `Packed package is missing ${binTarget}`);
    assert(!packedFiles.includes('binding.gyp'), 'Packed package would trigger a native build');

    const archiveIntegrity = `sha512-${createHash('sha512')
      .update(await readFile(candidate.path))
      .digest('base64')}`;
    assert(
      candidate.integrity === archiveIntegrity,
      'npm pack integrity does not match the archive bytes',
    );

    const spec = {
      packageName: manifest.name,
      version: candidate.version,
      binName,
      integrity: candidate.integrity,
      lifecycleScripts: 'forbidden',
    };
    const consumerRoot = async (name) => {
      const root = join(temporaryRoot, name);
      await mkdir(root);
      return root;
    };
    const fromArchive = (root, path = candidate.path) => ({
      root,
      source: { kind: 'archive', path },
      npmCliPath: npmCli,
    });

    const layoutRoot = await consumerRoot('layout');
    const prepared = await materializeNpmLocalArtifact(spec, fromArchive(layoutRoot));
    const installedPackage = join(
      layoutRoot,
      ...prepared.layout.split('/'),
      'node_modules',
      ...manifest.name.split('/'),
    );
    assert(
      prepared.launch.entrypointPath === join(installedPackage, binTarget),
      'Prepared entrypoint differs from the declared executable',
    );
    assert(prepared.verification.integrity === spec.integrity, 'Prepared integrity changed');
    const installedManifest = JSON.parse(
      await readFile(join(installedPackage, 'package.json'), 'utf8'),
    );
    assert(
      installedManifest.name === spec.packageName &&
        installedManifest.version === spec.version &&
        installedManifest.bin?.[binName] === binTarget,
      'Prepared package identity differs from the packed candidate',
    );
    assert(
      installLifecycleScripts.every((name) => installedManifest.scripts?.[name] === undefined),
      'The prepared package declares install-time scripts',
    );

    const conformance = await runNpmLocalArtifactConformance({
      spec,
      materialization: fromArchive(await consumerRoot('conformance')),
      expectedOutput: '',
    });

    await rejectsWith('Substituted integrity', 'integrity-mismatch', async () =>
      materializeNpmLocalArtifact(
        {
          ...spec,
          integrity: `sha512-${createHash('sha512').update('other').digest('base64')}`,
        },
        fromArchive(await consumerRoot('integrity-mismatch')),
      ),
    );
    await rejectsWith('Verification before preparation', 'not-materialized', async () =>
      verifyNpmLocalArtifact(spec, fromArchive(await consumerRoot('unprepared'))),
    );
    await rejectsWith('Relative consumer root', 'invalid-input', () =>
      materializeNpmLocalArtifact(spec, fromArchive('relative-root')),
    );
    await rejectsWith('Allowed lifecycle scripts', 'invalid-input', async () =>
      materializeNpmLocalArtifact(
        { ...spec, lifecycleScripts: 'allowed' },
        fromArchive(await consumerRoot('allowed-scripts')),
      ),
    );

    const probeSource = join(temporaryRoot, 'lifecycle-probe');
    await mkdir(probeSource);
    const marker = 'lifecycle-ran';
    const writeMarker = `node -e "require('node:fs').writeFileSync('${marker}', '')"`;
    await writeFile(
      join(probeSource, 'package.json'),
      `${JSON.stringify(
        {
          name: 'doc-rag-lifecycle-probe',
          version: '1.0.0',
          bin: { 'doc-rag-lifecycle-probe': 'cli.js' },
          scripts: { preinstall: writeMarker, install: writeMarker, postinstall: writeMarker },
        },
        null,
        2,
      )}\n`,
    );
    await writeFile(join(probeSource, 'cli.js'), "process.stdout.write('probe');\n");
    const probe = pack(probeSource, packDirectory);
    const lifecycle = await runNpmLocalArtifactConformance({
      spec: {
        packageName: probe.name,
        version: probe.version,
        binName: 'doc-rag-lifecycle-probe',
        integrity: probe.integrity,
        lifecycleScripts: 'forbidden',
      },
      materialization: fromArchive(await consumerRoot('lifecycle'), probe.path),
      expectedOutput: 'probe',
      lifecycleMarkerName: marker,
    });

    process.stdout.write(
      `Local artifact conformance passed for ${spec.packageName}@${spec.version} on ` +
        `${process.platform}: ${conformance.checks.length} artifact checks, ` +
        `${lifecycle.checks.length} lifecycle checks, 4 negative checks.\n`,
    );
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true, maxRetries: 3 });
  }
};

await main();
