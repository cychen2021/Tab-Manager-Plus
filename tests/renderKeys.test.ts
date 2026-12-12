import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { tabRenderKey, groupRenderKey, sameTileProps, windowRenderKey, type KeyTab, type KeyTileProps, type KeyWindowProps } from "../src/popup/renderKeys.ts";
import type { TabGroupInfo } from "../src/helpers/tabGroups.ts";

const tab = (over : KeyTab = {}) : KeyTab => ({ id: 1, index: 0, title: "T", url: "https://a.test/", status: "complete", ...over });
const tile = (over : Partial<KeyTileProps> = {}) : KeyTileProps => ({
	tab: tab(), selected: false, hidden: false, faded: false, id: "tab-1", searchActive: false, layout: "vertical", draggable: true, ...over
});
const win = (over : Partial<KeyWindowProps> = {}) : KeyWindowProps => ({
	window: { id: 7 }, tabs: [tab({ id: 1 }), tab({ id: 2, index: 1 })], hiddenTabs: new Set(), selection: new Set(), filterTabs: false,
	lastOpenWindow: 7, layout: "vertical", windowTitles: true, tabactions: true, searchActive: false, incognito: false, draggable: true, ...over
});
const group = (over : Partial<TabGroupInfo> = {}) : TabGroupInfo => ({ id: 4, title: "G", color: "blue", collapsed: false, ...over });

describe("a tile", () => {
	test("a new tab object with the same content draws the same", () => {
		assert.ok(sameTileProps(tile(), tile({ tab: tab() })));
	});
	test("every field it draws changes the key", () => {
		const base = tabRenderKey(tab());
		const changes : KeyTab[] = [
			{ title: "U" }, { url: "https://b.test/" }, { pendingUrl: "https://c.test/" }, { favIconUrl: "x" }, { status: "loading" },
			{ pinned: true }, { active: true }, { highlighted: true }, { audible: true }, { discarded: true }, { incognito: true },
			{ lastAccessed: 5 }, { groupId: 3 }, { mutedInfo: { muted: true } }, { index: 4 }, { id: 9 },
		];
		for (const c of changes) assert.notEqual(tabRenderKey(tab(c)), base, JSON.stringify(c));
	});
	test("a field it does not draw changes nothing", () => {
		assert.equal(tabRenderKey({ ...tab(), width: 100, height: 50, openerTabId: 3 } as KeyTab), tabRenderKey(tab()));
	});
	test("each flag and the group make it draw again", () => {
		for (const c of [{ selected: true }, { keyCursor: true }, { hidden: true }, { faded: true }, { searchActive: true }, { layout: "blocks" },
			{ draggable: false }, { groupHidden: true }, { groupJoinsPrev: true }, { groupJoinsNext: true }, { query: {} }, { group: group() }] as Partial<KeyTileProps>[]) {
			assert.equal(sameTileProps(tile(), tile(c)), false, JSON.stringify(c));
		}
		assert.equal(sameTileProps(tile({ group: group() }), tile({ group: group({ title: "H" }) })), false);
		assert.equal(sameTileProps(tile({ group: group() }), tile({ group: group({ color: "red" }) })), false);
		assert.equal(sameTileProps(tile({ group: group() }), tile({ group: group({ collapsed: true }) })), false);
		assert.ok(sameTileProps(tile({ group: group() }), tile({ group: group() })));
	});
	test("the same query object is the same, a new one is not", () => {
		const q = {};
		assert.ok(sameTileProps(tile({ query: q }), tile({ query: q })));
		assert.equal(sameTileProps(tile({ query: q }), tile({ query: {} })), false);
	});
});

describe("a window card", () => {
	test("new arrays, Maps and Sets with the same content draw the same", () => {
		assert.equal(windowRenderKey(win({ tabGroups: new Map([[4, group()]]), collapsedGroups: new Set([4]) })),
			windowRenderKey(win({ tabGroups: new Map([[4, group()]]), collapsedGroups: new Set([4]) })));
	});
	test("a selected tab, a hidden or faded one, the cursor", () => {
		const base = windowRenderKey(win());
		assert.notEqual(windowRenderKey(win({ selection: new Set([2]) })), base);
		assert.notEqual(windowRenderKey(win({ hiddenTabs: new Set([2]) })), base);
		assert.notEqual(windowRenderKey(win({ hiddenTabs: new Set([2]), filterTabs: true })), windowRenderKey(win({ hiddenTabs: new Set([2]) })));
		assert.notEqual(windowRenderKey(win({ keyCursor: 2 })), base);
		// the cursor in another window is no change here
		assert.equal(windowRenderKey(win({ keyCursor: 99 })), base);
	});
	test("a tab of the window changing, added or gone", () => {
		const base = windowRenderKey(win());
		assert.notEqual(windowRenderKey(win({ tabs: [tab({ id: 1, title: "N" }), tab({ id: 2, index: 1 })] })), base);
		assert.notEqual(windowRenderKey(win({ tabs: [tab({ id: 1 })] })), base);
		assert.notEqual(windowRenderKey(win({ tabs: [tab({ id: 1 }), tab({ id: 2, index: 1 }), tab({ id: 3, index: 2 })] })), base);
	});
	test("a group's name, color, collapsed state, and the list's own collapsing", () => {
		const tabs = [tab({ id: 1, groupId: 4 }), tab({ id: 2, index: 1 })];
		const base = windowRenderKey(win({ tabs, tabGroups: new Map([[4, group()]]) }));
		for (const g of [group({ title: "H" }), group({ color: "red" }), group({ collapsed: true })]) {
			assert.notEqual(windowRenderKey(win({ tabs, tabGroups: new Map([[4, g]]) })), base);
		}
		assert.notEqual(windowRenderKey(win({ tabs, tabGroups: new Map([[4, group()]]), collapsedGroups: new Set([4]) })), base);
	});
	test("the window's own props", () => {
		const base = windowRenderKey(win());
		for (const c of [{ layout: "blocks" }, { windowTitles: false }, { tabactions: false }, { compact: true }, { searchActive: true }, { filterTabs: true },
			{ name: "N" }, { color: "color1" }, { order: 3 }, { incognito: true }, { lastOpenWindow: 1 }, { window: { id: 7, state: "minimized" } },
			{ window: { id: 7, title: "x" } }, { sessionsFeature: true }] as Partial<KeyWindowProps>[]) {
			assert.notEqual(windowRenderKey(win(c)), base, JSON.stringify(c));
		}
	});
});

test("a group with no info has an empty key", () => {
	assert.equal(groupRenderKey(undefined), "");
});
