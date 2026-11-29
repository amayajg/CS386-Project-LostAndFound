// Starts the real app for the acceptance tests, on its own port and with
// an empty in-memory database, so the tests never touch lost-and-found.db
// and don't clash with a dev server already running on 8080.
// Playwright starts and stops this automatically (see playwright.config.js).

// must be set BEFORE db.js is loaded (it opens the database right away)
process.env.DB_PATH = ':memory:';

const app = require('../../index'); // loading index.js also runs the migrations

const PORT = 8081;

app.listen(PORT, '127.0.0.1', () => {
	console.log(`Acceptance test server running at http://127.0.0.1:${PORT}`);
});
