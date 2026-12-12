"use strict";

// What a tab tile and a window card show, as strings and flags, so a card can
// tell whether a refresh changed anything it draws (views/Tab.tsx and
// views/Window.tsx shouldComponentUpdate). A refresh reads every window again
// and hands each card new tab objects, new arrays and new Maps with the same
// content, and the selection and the search's hidden tabs are Sets changed in
// place: identity says nothing, so the content is compared.
//
// Whatever a card draws has to be in here: a field left out is a card that does
// not update when it changes. tests/renderKeys.test.ts checks the fields.
// Pure (no browser APIs), unit tested.

import { groupOf, NO_GROUP } from "../helpers/tabGroups.ts";
import type { TabGroupInfo } from "../helpers/tabGroups.ts";
import { tabShow } from "./selectedShown.ts";

// the parts of a tab (browser tab or saved tab) the tile draws or styles itself by
export interface KeyTab {
	id? : number;
	index? : number;
	title? : string;
	url? : string;
	pendingUrl? : string;
	favIconUrl? : string;
	status? : string;
	pinned? : boolean;
	active? : boolean;
	highlighted? : boolean;
	audible? : boolean;
	discarded? : boolean;
	incognito? : boolean;
	lastAccessed? : number;
	groupId? : number;
	mutedInfo? : { muted? : boolean, reason? : string };
}

const SEP = "\u0001";

// one tab's drawn fields
export function tabRenderKey(t : KeyTab) : string {
	return [
		t.id, t.index, t.title, t.url, t.pendingUrl, t.favIconUrl, t.status,
		t.pinned ? 1 : 0, t.active ? 1 : 0, t.highlighted ? 1 : 0, t.audible ? 1 : 0, t.discarded ? 1 : 0,
		t.incognito ? 1 : 0, t.lastAccessed, t.groupId,
		t.mutedInfo && t.mutedInfo.muted ? 1 : 0, t.mutedInfo ? t.mutedInfo.reason : ""
	].join(SEP);
}

export function groupRenderKey(g : TabGroupInfo | undefined) : string {
	return g ? [g.id, g.title, g.color, g.collapsed ? 1 : 0].join(SEP) : "";
}

// the props of a tile that are not objects the refresh replaces
export interface KeyTileProps {
	tab : KeyTab;
	group? : TabGroupInfo;
	selected : boolean;
	keyCursor? : boolean;
	hidden : boolean;
	faded : boolean;
	id : string;
	searchActive : boolean;
	query? : unknown;
	layout : string;
	draggable : boolean;
	groupHidden? : boolean;
	groupJoinsPrev? : boolean;
	groupJoinsNext? : boolean;
	// a saved tab: dropping an open tab on it, and what it opens, are in the handlers
	onOpen? : unknown;
}

// Whether a tile draws the same: every flag and string it is drawn from. Its
// handlers read this.props when the event comes, which React keeps current
// whether or not the tile renders, so they need no part in this.
export function sameTileProps(a : KeyTileProps, b : KeyTileProps) : boolean {
	return a.selected === b.selected && !a.keyCursor === !b.keyCursor && a.hidden === b.hidden && a.faded === b.faded
		&& a.id === b.id && a.searchActive === b.searchActive && a.query === b.query && a.layout === b.layout
		&& a.draggable === b.draggable && !a.groupHidden === !b.groupHidden
		&& !a.groupJoinsPrev === !b.groupJoinsPrev && !a.groupJoinsNext === !b.groupJoinsNext
		&& !a.onOpen === !b.onOpen
		&& groupRenderKey(a.group) === groupRenderKey(b.group)
		&& (a.tab === b.tab || tabRenderKey(a.tab) === tabRenderKey(b.tab));
}

// the parts of a window card's props that decide what it draws
export interface KeyWindowProps {
	window? : { id? : number, incognito? : boolean, state? : string, title? : string };
	tabs : readonly KeyTab[];
	tabGroups? : Map<number, TabGroupInfo>;
	collapsedGroups? : Set<number>;
	hiddenTabs : ReadonlySet<number>;
	selection : ReadonlySet<number>;
	filterTabs : boolean;
	keyCursor? : number;
	lastOpenWindow : number;
	layout : string;
	windowTitles : boolean;
	tabactions : boolean;
	sessionsFeature? : boolean;
	compact? : boolean;
	searchActive : boolean;
	name? : string;
	color? : string;
	order? : number;
	incognito : boolean;
	draggable : boolean;
}

// Everything a window card draws, in one string; the card renders when it
// changes. The time-dependent parts ("5 minutes ago") are the caller's, as
// they depend on the clock and not on the props.
export function windowRenderKey(p : KeyWindowProps) : string {
	const w = p.window || {};
	const head = [
		w.id, w.incognito ? 1 : 0, w.state, w.title,
		p.lastOpenWindow === w.id ? 1 : 0, p.layout, p.windowTitles ? 1 : 0, p.tabactions ? 1 : 0,
		p.sessionsFeature ? 1 : 0, p.compact ? 1 : 0, p.searchActive ? 1 : 0, p.filterTabs ? 1 : 0,
		p.name, p.color, p.order, p.incognito ? 1 : 0, p.draggable ? 1 : 0, p.tabs.length
	].join(SEP);
	const tabs : string[] = [];
	for (const t of p.tabs) {
		const g = groupOf(t, p.tabGroups);
		tabs.push([
			tabRenderKey(t),
			p.selection.has(t.id as number) ? 1 : 0,
			tabShow(t.id as number, p.hiddenTabs, p.filterTabs, p.selection),
			p.keyCursor === t.id ? 1 : 0,
			groupRenderKey(g),
			g && p.collapsedGroups && p.collapsedGroups.has(g.id) ? 1 : 0,
			t.groupId === undefined ? NO_GROUP : t.groupId
		].join(SEP));
	}
	return head + "\u0002" + tabs.join("\u0003");
}
