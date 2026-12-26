import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { coverageOptions } from './vitest.coverage.ts';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/integration/**/*.test.tsx'],
    environment: 'jsdom',
    setupFiles: ['tests/integration/setup.ts'],
    coverage: coverageOptions('integration', [
      'src/App.tsx',
      'src/{components,content,model,pages}/**/*.{ts,tsx}',
    ]),
  },
});
