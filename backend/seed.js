const path = require('node:path');
const { db, runMigrations } = require('./db');
const mockData = require(path.join(__dirname, '..', 'public', 'data', 'mockData.json'));


function seed() {
	// make sure the tables exist (same as when the server starts)
	runMigrations();

	db.exec("CREATE TABLE IF NOT EXISTS SeedRecord (Timestamp REAL);")
	
	// never add duplicates on top of real or already-seeded data
	const { count } = db.prepare('SELECT COUNT(*) AS count FROM SeedRecord;').get();
	if (count > 0) {
		console.log(`Database has already been seeded.`);
		return;
	}
	
	db.exec("BEGIN;")
	try {
		const insert = db.prepare(`
			INSERT INTO Item (
				Type, Name, CategoryId, Color, Brand,
				Description, Date, LocationId, Status, ReportedBy
			)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
		
		const insertContact = db.prepare(`
			INSERT INTO LostReportContact (ItemId, Email) VALUES (?, ?)`);
		const emailOf = new Map(mockData.users.map((user) => [user.id, user.email]));
		
		// Lost reports also get contact info, so inbox can find them by email
		for (const item of mockData.items) {
			const result = insert.run(
				item.type,
				item.name,
				item.categoryId,
				item.color,
				item.brand,
				item.description,
				item.date,
				item.locationId,
				item.status,
				item.reportedBy,
			);
		
			if (item.type === 'lost' && emailOf.has(item.reportedBy)) {
				insertContact.run(Number(result.lastInsertRowid), emailOf.get(item.reportedBy));
			}
		}
	
		db.exec("INSERT INTO SeedRecord (Timestamp) VALUES (strftime('%s', 'now'));");
	
		db.exec("COMMIT;");
		
		console.log(`Seeded ${mockData.items.length} items.`);
	} catch (ex) {
		db.exec("ROLLBACK;");
		throw ex;
	}
}

if (require.main == module) {
	seed();
}
