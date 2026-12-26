import { defineConfig } from 'vitest/config';
import { coverageOptions } from './vitest.coverage.ts';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    coverage: coverageOptions('unit', ['src/model/**/*.ts']),
  },
});
