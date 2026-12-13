import { defineConfig } from '@playwright/test';
import base from '../../playwright.config.ts';

/** The UI-critique mocks taken from the live e2e build (`node art/ui-critique/shoot.mjs` runs it). */
export default defineConfig({ ...base, testDir: '.', testMatch: 'live.capture.ts', reporter: 'list', retries: 1 });
