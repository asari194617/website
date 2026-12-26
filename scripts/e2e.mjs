import { spawnSync } from 'node:child_process';
import { glob, mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import libCoverage from 'istanbul-lib-coverage';
import libReport from 'istanbul-lib-report';
import libSourceMaps from 'istanbul-lib-source-maps';
import reports from 'istanbul-reports';
import { coverageMetrics, coverageMinimum } from './coverage-policy.mjs';

const directory = 'coverage/e2e';
const parts = `${directory}/parts`;

function run(file, args) {
  const result = spawnSync(process.execPath, [file, ...args], {
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

await rm(directory, { force: true, recursive: true });
await mkdir(parts, { recursive: true });

const build = run('node_modules/vite/bin/vite.js', ['build', '--mode', 'e2e']);
if (build !== 0) process.exit(build);

const testResult = run('node_modules/@playwright/test/cli.js', ['test']);
const browserCoverage = libCoverage.createCoverageMap();

for (const name of await readdir(parts)) {
  browserCoverage.merge(JSON.parse(await readFile(`${parts}/${name}`, 'utf8')));
}

const mapStore = libSourceMaps.createSourceMapStore();
const coverageMap = await mapStore.transformCoverage(browserCoverage);
const reportContext = libReport.createContext({ dir: directory, coverageMap });
for (const reporter of ['text', 'json-summary', 'html']) {
  reports.create(reporter).execute(reportContext);
}

const coveredFiles = new Set(coverageMap.files().map((file) => resolve(file)));
const missingFiles = [];
for await (const file of glob('src/**/*.{ts,tsx}', {
  exclude: ['**/*.stories.tsx'],
})) {
  if (!coveredFiles.has(resolve(file))) missingFiles.push(file);
}

if (missingFiles.length) {
  console.error('Missing browser coverage for', missingFiles.join(', '));
}

const summary = coverageMap.getCoverageSummary();
const failed = coverageMetrics.filter(
  (metric) => summary[metric].pct < coverageMinimum,
);
for (const metric of failed) {
  console.error(
    `E2E ${metric} coverage ${summary[metric].pct}% is below ${coverageMinimum}%.`,
  );
}

process.exitCode =
  testResult || Number(Boolean(missingFiles.length || failed.length));
