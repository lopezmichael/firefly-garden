import { defineConfig } from '@playwright/test';
import base from './playwright.config.ts';

/**
 * The screen map (`npm run screens`): the same e2e build and phone viewport as the smoke test,
 * running only `apps/game/e2e/screens.capture.ts`, which saves a screenshot per screen.
 */
export default defineConfig({
  ...base,
  testMatch: 'screens.capture.ts',
  reporter: 'list',
  retries: 1,
});
