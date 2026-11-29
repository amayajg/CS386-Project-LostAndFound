// Playwright settings for the acceptance tests (npm run test:acceptance)
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
	testDir: './tests/acceptance',
	// the steps share one database, so run them in order, one at a time
	workers: 1,
	// a readable list in the terminal, plus an HTML report with screenshots
	reporter: [['list'], ['html', { open: 'never' }]],
	use: {
		baseURL: 'http://127.0.0.1:8081',
		screenshot: 'on',
	},
	// start a fresh copy of the app before the tests, stop it afterwards
	webServer: {
		command: 'node tests/acceptance/server.js',
		url: 'http://127.0.0.1:8081/api/v1/health',
		reuseExistingServer: false,
	},
});
