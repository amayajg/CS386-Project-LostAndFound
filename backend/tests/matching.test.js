
// Tests for the lost and found matching system

const { test } = require('node:test');
const assert = require('node:assert/strict');

const { findPotentialMatch, calculateMatchScore } = require('../matching');

// Test that two similar items receive a high match score
test('Similar lost and found items should be flagged for staff review', () => {
    const lostItem = {
        type: 'lost',
        status: 'open',
        categoryId: 'C001',
        name: 'Velcro Wallet',
        color: 'black',
        brand: 'Nike',
        description: 'small blue logo',
        locationId: 'LOC001',
        date: '2026-11-20'
    };

    const foundItem = {
        type: 'found',
        status: 'unclaimed',
        categoryId: 'C001',
        name: 'Black Wallet',
        color: 'black',
        brand: 'Nike',
        description: 'small blue logo',
        locationId: 'LOC001',
        date: '2026-11-21'
    };

    const result = findPotentialMatch(lostItem, foundItem);

    // Check that the items are considered a match
    assert.notEqual(result, null);

    // Check the score and staff review flag
    assert.equal(result.score, 100);
    assert.equal(result.requiresStaffReview, true);
});

// Test that unrelated items are not considered a match
test('Different items should not be returned as potential matches', () => {
    const lostItem = {
        type: 'lost',
        status: 'open',
        categoryId: 'C001',
        name: 'Velcro Wallet',
        color: 'black',
        brand: 'Nike',
        description: 'small blue logo',
        locationId: 'LOC001',
        date: '2026-11-10'
    };

    const foundItem = {
        type: 'found',
        status: 'unclaimed',
        categoryId: 'C001',
        name: 'Travel Backpack',
        color: 'red',
        brand: 'Adidas',
        description: 'large green backpack',
        locationId: 'LOC002',
        date: '2026-11-25'
    };

    const result = findPotentialMatch(lostItem, foundItem);

    // Check that no potential match is returned
    assert.equal(result, null);
});

// Small helpers for the tests below: an open lost report and an unclaimed
// found item in the same category; each test changes only what it checks
const lost = (details) => ({ type: 'lost', status: 'open', categoryId: 'C001', ...details });
const found = (details) => ({ type: 'found', status: 'unclaimed', categoryId: 'C001', ...details });

// Test that a shared color is only counted once
test('A color word in both names does not also count as a shared name word', () => {
    const lostItem = lost({ name: 'Black Water Bottle', color: 'Black', locationId: 'LOC001', date: '2026-11-20' });
    const foundItem = found({ name: 'Black Thermos', color: 'Black', locationId: 'LOC002', date: '2026-11-21' });

    // only the color (20) and date (5) match, which is not enough
    assert.equal(calculateMatchScore(lostItem, foundItem), 25);
    assert.equal(findPotentialMatch(lostItem, foundItem), null);
});

// Test that the date points need the item to be found after it was lost
test('An item found before it was lost gets no date points', () => {
    const lostItem = lost({ name: 'Wallet', locationId: 'LOC001', date: '2026-11-20' });
    const foundBefore = found({ name: 'Wallet', locationId: 'LOC001', date: '2026-11-14' });
    const foundAfter = found({ name: 'Wallet', locationId: 'LOC001', date: '2026-11-22' });

    // name (25) + location (20), plus 5 only when found after it was lost
    assert.equal(calculateMatchScore(lostItem, foundBefore), 45);
    assert.equal(calculateMatchScore(lostItem, foundAfter), 50);
});
