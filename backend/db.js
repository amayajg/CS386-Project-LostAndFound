const { DatabaseSync } = require('node:sqlite');
const migrations = require('./migrations');

// tests set DB_PATH to ':memory:' so they never touch the real database file
const db = new DatabaseSync(process.env.DB_PATH || "lost-and-found.db");

module.exports = {
	runMigrations: function () {
		for (let i = 0; i < migrations.length; ++i)
		{
			db.exec(migrations[i]);
		}
	},
	query: function (text, ...params) {
		return db.prepare(text).all(...params);
	},
	// Runs work() as one transaction: if any step throws, every change is
	// undone (ROLLBACK) and the error is passed on. Returns work()'s result.
	inTransaction: function (work) {
		db.exec('BEGIN');
		try {
			const result = work();
			db.exec('COMMIT');
			return result;
		} catch (error) {
			db.exec('ROLLBACK');
			throw error;
		}
	},
	db
}