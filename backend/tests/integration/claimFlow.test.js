// Integration test: the whole life of a lost report, through the real API.
//
// Components working together:
//   - index.js       Express app: JSON body parsing, routing to /api/v1/items
//   - items.js       item routes: create, list, matches, claim, pickup
//   - matching.js    match scoring: called by the matches and claim routes
//   - db.js + migrations.js   a real SQLite database (in memory)

// must be set BEFORE db.js is loaded (it opens the database right away)
process.env.DB_PATH = ':memory:';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../../index'); // loading index.js also runs the migrations
const { db } = require('../../db');

let server;
let url;

// start the real app on a free port
before(() => {
	server = app.listen(0);
	url = `http://127.0.0.1:${server.address().port}/api/v1/items`;
});

after(async () => {
	await new Promise((resolve) => server.close(resolve));
});

// small helpers so the test reads like the workflow
const post = (path, body) =>
	fetch(`${url}${path}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	});
const statusOf = (id) => db.prepare('SELECT Status FROM Item WHERE Id = ?').get(id).Status;

test('a lost report is matched, claimed, and picked up', async () => {
	// --- 1. a student reports a lost wallet (saved with their email) ---
	const lostRes = await post('', {
		type: 'lost',
		name: 'Black Wallet',
		categoryId: 'C003', // Personal Items
		color: 'Black',
		description: 'Small black wallet with my student ID',
		date: '2026-11-18',
		locationId: '28', // Cline Library
		email: 'lk123@nau.edu',
	});
	assert.equal(lostRes.status, 201);
	const lostId = (await lostRes.json()).id;

	// the report and its contact info were saved together
	const contact = db.prepare('SELECT Email FROM LostReportContact WHERE ItemId = ?').get(lostId);
	assert.equal(contact.Email, 'lk123@nau.edu');

	// --- 2. staff log a wallet that was turned in at the same building ---
	const foundRes = await post('', {
		type: 'found',
		name: 'Wallet',
		categoryId: 'C003',
		color: 'Black',
		description: 'Black wallet',
		date: '2026-11-19',
		locationId: '28',
		status: 'unclaimed',
	});
	assert.equal(foundRes.status, 201);
	const foundId = (await foundRes.json()).id;

	// --- 3. the student's inbox finds the report by email ---
	const inboxRes = await fetch(`${url}?type=lost&email=lk123@nau.edu`);
	const inbox = await inboxRes.json();
	assert.equal(inbox.length, 1);
	assert.equal(inbox[0].id, lostId);
	assert.equal(inbox[0].status, 'open');

	// --- 4. the matching module finds the wallet, with limited details only ---
	const matchesRes = await fetch(`${url}/${lostId}/matches`);
	const matches = await matchesRes.json();
	assert.equal(matches.length, 1);
	assert.equal(matches[0].id, foundId);
	assert.equal(matches[0].locationName, 'Cline Library');
	assert.equal(matches[0].description, undefined);

	// --- 5. the student claims it: a Claim row is saved, both items change ---
	const claimRes = await post(`/${lostId}/claim`, { foundItemId: foundId });
	assert.equal(claimRes.status, 201);
	assert.equal(statusOf(lostId), 'ready');
	assert.equal(statusOf(foundId), 'held');
	const claim = db.prepare('SELECT FoundItemId FROM Claim WHERE LostItemId = ?').get(lostId);
	assert.equal(claim.FoundItemId, foundId);

	// the student sees where to pick it up; staff see whose ID to check
	const [readyReport] = await (await fetch(`${url}?type=lost&email=lk123@nau.edu`)).json();
	assert.equal(readyReport.pickupLocationName, 'Cline Library');
	const [heldItem] = await (await fetch(`${url}?type=found&q=wallet`)).json();
	assert.equal(heldItem.heldForEmail, 'lk123@nau.edu');

	// a held item no longer shows up as a match for anyone
	const afterClaim = await (await fetch(`${url}/${lostId}/matches`)).json();
	assert.equal(afterClaim.length, 0);

	// --- 6. staff mark it picked up: the report closes ---
	const pickupRes = await post(`/${foundId}/pickup`, {});
	assert.equal(pickupRes.status, 200);
	assert.equal(statusOf(lostId), 'resolved');
	assert.equal(statusOf(foundId), 'resolved');
});
