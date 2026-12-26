import type { CoverageOptions } from 'vitest/node';
import { coverageMinimum } from './scripts/coverage-policy.mjs';

export function coverageOptions(
  suite: string,
  include: string[],
): CoverageOptions {
  return {
    provider: 'v8',
    reportsDirectory: `coverage/${suite}`,
    reporter: ['text', 'json-summary', 'html'],
    include,
    exclude: ['**/*.stories.*'],
    thresholds: {
      lines: coverageMinimum,
      statements: coverageMinimum,
      functions: coverageMinimum,
      branches: coverageMinimum,
    },
  };
}
