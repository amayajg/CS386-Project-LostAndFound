const { test, mock } = require('node:test');
const Popup = require('../../public/js/popup');
const ZoneBuildingSelector = require('../../public/js/zoneBuildingSelector');
const assert = require('node:assert/strict');
const ItemReportForm = require('../../public/js/itemReportForm');

// Test validation
test('ItemReportForm accepts valid item data', () => {
	// arrange
	const form = new ItemReportForm({}, {}, {});

	const item = {
		name: 'Wallet',
		categoryId: 'C003',
		description: 'Black wallet',
		date: '2026-11-28',
		locationId: '28',
	};

	// act
	const result = form.validate(item);

	// assert
	assert.equal(result, true);
});

test('ItemReportForm rejects missing required fields', () => {
	const form = new ItemReportForm({}, {}, {});

	assert.equal(form.validate({}), false);
});

// do not run beforeSubmit() when requirement not fulfilled
// show error message to user
// submit button will be active again.
test('ItemReportForm stops submission when validation fails', async () => {
	// arrange
	const message = {};
	const button = {};
	const form = new ItemReportForm({}, message, button);

	mock.method(global, 'FormData', function () {});
	mock.method(form, 'buildItem', () => ({}));
	const beforeSubmit = mock.method(form, 'beforeSubmit');

	try {
		// act
		await form.submit();

		// assert
		assert.equal(beforeSubmit.mock.callCount(), 0);
		assert.equal(message.textContent, 'Please fill out all required fields.');
		assert.equal(button.disabled, false);
	} finally {
		mock.restoreAll();
	}
});

// Test popup confirmation and cancellation
test('Popup returns true for confirm and false for cancel', async () => {
	// arrange
	const dialog = {
		showModal() {},
		close(value) {
			this.returnValue = value;
			this.onclose();
		},
	};

	const elements = {
		popup: dialog,
		popupIcon: {},
		popupTitle: {},
		popupMessage: {},
		popupCancel: {},
		popupConfirm: {},
	};

	global.document = {
		getElementById(id) {
			return elements[id];
		},
	};

	try {
		// act - confirm
		const confirm = Popup.show('Remove Item', 'Are you sure?', 'info', true);
		elements.popupConfirm.onclick();

		// assert
		assert.equal(await confirm, true);

		// act - cancel
		const cancel = Popup.show('Remove Item', 'Are you sure?', 'info', true);
		elements.popupCancel.onclick();

		// assert
		assert.equal(await cancel, false);
	} finally {
		delete global.document;
	}
});

test('Staff navigation shows staff menu links', async () => {
	// arrange
	const elements = {};

	global.document = {
		getElementById(id) {
			return (elements[id] ??= {
				addEventListener() {},
			});
		},
	};

	global.localStorage = {
		getItem: () => 'staff',
	};

	mock.method(global, 'fetch', async () => ({
		text: async () => '',
	}));

	try {
		// act
		require('../../public/js/navbar');
		await new Promise((resolve) => setImmediate(resolve));

		// assert
		assert.equal(elements.reportLostLink.hidden, true);
		assert.equal(elements.registerFoundLink.hidden, false);
		assert.equal(elements.manageItemsLink.hidden, false);
	} finally {
		mock.restoreAll();
		delete global.document;
		delete global.localStorage;
		delete require.cache[require.resolve('../../public/js/navbar')];
	}
});

test('ZoneBuildingSelector ignores outdated responses', async () => {
	// arrange
	const zone = { value: 'North' };
	const buildings = { innerHTML: '' };
	const selector = new ZoneBuildingSelector(zone, buildings);

	mock.method(global, 'fetch', async () => ({
		ok: true,
		json: async () => {
			selector.requestId++;
			return [];
		},
	}));

	try {
		// act
		await selector.loadBuildings();

		// assert
		assert.equal(buildings.innerHTML, '');
	} finally {
		mock.restoreAll();
	}
});
