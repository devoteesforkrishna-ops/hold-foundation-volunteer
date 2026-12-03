import { defineConfig,devices } from '@playwright/test'
export default defineConfig({
 testDir:'./tests/e2e', retries:process.env.CI?1:0, workers:1,
 use:{baseURL:'http://localhost:5173',trace:'off',screenshot:'off',video:'off'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome'],channel:process.env.HOLD_PLAYWRIGHT_CHANNEL||undefined}}],
 webServer:{command:'npm run dev -- --host localhost --strictPort',url:'http://localhost:5173',reuseExistingServer:!process.env.CI},
})
