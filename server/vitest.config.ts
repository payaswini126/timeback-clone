import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', env: { NODE_ENV: 'test', SQLITE_FILE: ':memory:', MINUTELY_TODAY: '2026-12-10' }, pool: 'forks' },
});
