import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Named here because the default pattern of vitest skips it on purpose: see the top of that file.
    include: ['games/gate-shooter/tools/draw-stage-pictures.ts'],
  },
});
