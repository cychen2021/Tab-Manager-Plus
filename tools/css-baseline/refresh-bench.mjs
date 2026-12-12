// refresh-bench.mjs [--tabs <n>] [--runs <n>] [--layout vertical|blocks|horizontal] [--chrome]
//
// What a refresh costs the real popup when nothing on screen changed: the
// browser fires a tab event, the popup reads every window again (new tab
// objects, same content) and renders. Fires tabs.onCreated `runs` times with `tabs`
// extra tabs in "Work" (fake-browser.js __fakeMany) and prints the median
// wall time per refresh and the main thread's busy time (CDP TaskDuration).
// Run it in two trees to compare a change:  node tools/css-baseline/refresh-bench.mjs
import {homedir} from 'node:os'
import {join} from 'node:path'
import {existsSync, readdirSync} from 'node:fs'
import {buildApp} from './build-app.mjs'
import {serve} from './serve.mjs'

const arg = (name, dflt) => { const i = process.argv.indexOf('--' + name); return i < 0 ? dflt : process.argv[i + 1] }
const TABS = +arg('tabs', 300), RUNS = +arg('runs', 30), LAYOUT = arg('layout', 'vertical')
const chrome = process.argv.includes('--chrome')

await buildApp({chrome})
const {server, origin} = await serve()
const puppeteer = (await import('puppeteer-core')).default
const pinned = join(homedir(), '.cache', 'puppeteer', 'chrome')
const exe = [process.env.CHROME_PATH, ...(existsSync(pinned) ? readdirSync(pinned).sort().reverse().map((d) => join(pinned, d, 'chrome-win64', 'chrome.exe')) : [])].filter(Boolean).find((p) => existsSync(p))
const browser = await puppeteer.launch({headless: true, executablePath: exe, args: ['--force-color-profile=srgb']})
try {
	const ctx = await browser.createBrowserContext()
	const page = await ctx.newPage()
	await page.setViewport({width: 800, height: 600})
	await page.evaluateOnNewDocument((n, layout) => {
		window.__fakeMany = n
		window.__fakeSeed = {layout, animations: false}
	}, TABS, LAYOUT)
	await page.goto(origin + '/popup.html', {waitUntil: 'load'})
	await page.waitForFunction((n) => document.querySelectorAll('.icon.tab').length >= n, {timeout: 30000}, TABS)
	await page.evaluate(() => new Promise((r) => setTimeout(r, 1500)))
	const cdp = await page.createCDPSession()
	await cdp.send('Performance.enable')
	const task = async () => (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'TaskDuration').value
	const walls = [], busy = []
	for (let i = 0; i < RUNS + 3; i++) {
		const t0 = await task()
		const wall = await page.evaluate(() => new Promise((resolve) => {
			const start = performance.now()
			globalThis.__fakeEmit('tabs.onCreated', {})
			// the refresh reads the windows (async), renders; wait for the frame after it
			setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - start))), 150)
		}))
		const t1 = await task()
		if (i >= 3) { walls.push(wall - 150); busy.push((t1 - t0) * 1000) }
	}
	const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
	console.log(`${TABS} extra tabs, ${LAYOUT}, ${RUNS} refreshes: main thread busy ${med(busy).toFixed(1)} ms per refresh (median), wall ${med(walls).toFixed(1)} ms`)
} finally {
	await browser.close()
	server.close()
}
