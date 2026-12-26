import { fileURLToPath } from 'node:url';
import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { createInstrumenter } from 'istanbul-lib-instrument';
import { defineConfig, type Plugin } from 'vite';

function browserCoverage(): Plugin {
  const source = fileURLToPath(new URL('./src/', import.meta.url));
  const instrumenter = createInstrumenter({
    esModules: true,
    produceSourceMap: true,
  });

  return {
    name: 'browser-coverage',
    enforce: 'post',
    transform(code, id) {
      if (
        !id.startsWith(source) ||
        !/\.(tsx|ts)$/.test(id) ||
        id.includes('.stories.')
      )
        return;
      // Istanbul's declaration types the source map version as a string.
      type IstanbulMap = Parameters<typeof instrumenter.instrumentSync>[2];
      const inputMap = this.getCombinedSourcemap() as unknown as IstanbulMap;
      const instrumented = instrumenter.instrumentSync(code, id, inputMap);
      return {
        code: instrumented,
        map: JSON.stringify(instrumenter.lastSourceMap()),
      };
    },
  };
}

export default defineConfig(({ mode }) => {
  const e2e = mode === 'e2e';
  return {
    plugins: [react(), e2e ? browserCoverage() : cloudflare()],
    build: e2e ? { sourcemap: true, outDir: 'dist-e2e' } : undefined,
  };
});
