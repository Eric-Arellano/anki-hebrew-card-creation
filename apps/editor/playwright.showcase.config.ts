// `pnpm showcase`: the gate's sandbox, editor and browser, writing the site's pictures rather than
// comparing them.
import { defineConfig } from '@playwright/test';
import config from './playwright.config.ts';

export default defineConfig({
  ...config,
  testMatch: 'showcase*.ts',
});
