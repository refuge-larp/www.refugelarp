// Checks every page at phone and desktop size. Serve the site on port 8799 first, or set SITE_URL.
const { chromium } = require('playwright')
const { readdirSync } = require('fs')
const base = process.env.SITE_URL || 'http://127.0.0.1:8799/'
const pages = readdirSync('.').filter(name => name.endsWith('.html'))
const pad = n => String(n).padStart(2, '0')
const inDays = n => { const d = new Date(Date.now() + n * 864e5); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const weekend = { city: 'Seattle', state: 'WA', campaign_id: 1 }
const live = [
  { ...weekend, id: 1, start_date: inDays(20), end_date: inDays(22), chapter_id: 8, campaign: { name: 'Live campaign' }, name: 'Weekend (tentative)' },
  { ...weekend, id: 2, start_date: inDays(5), end_date: inDays(6), chapter_id: 8, name: 'Cancelled event' },
  { ...weekend, id: 3, start_date: inDays(-9), end_date: inDays(-7), chapter_id: 8, name: 'Past event' }
]
const expect = (ok, message) => { if (!ok) throw new Error(message) }

;(async () => {
  const browser = await chromium.launch()
  const ids = {}, links = []
  for (const width of [320, 390, 1440]) {
    for (const name of pages) {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      const problems = []
      page.on('pageerror', error => problems.push(error.message))
      page.on('response', response => { if (response.url().startsWith(base) && response.status() >= 400) problems.push(response.url()) })
      await page.route('https://db.refugelarp.org/events.json*', route => route.abort())
      await page.goto(base + name)
      await page.waitForTimeout(500)
      const facts = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth,
        headings: document.querySelectorAll('h1').length,
        broken: [...document.images].filter(image => image.complete && !image.naturalWidth).length
      }))
      expect(!problems.length && !facts.overflow && facts.headings === 1 && !facts.broken, JSON.stringify({ name, width, problems, facts }))
      ids[name] = await page.$$eval('[id]', all => all.map(node => node.id))
      links.push(...(await page.$$eval('a[href]', all => all.map(node => node.getAttribute('href')))).map(href => [name, href]))
      await page.close()
    }
  }
  for (const [name, href] of links.filter(([, href]) => !/^https?:/.test(href))) {
    const [file, id] = href.split('#')
    expect(ids[file || name] && (!id || ids[file || name].includes(id)), `${name} links to missing ${href}`)
  }

  const page = await browser.newPage()
  await page.route('https://db.refugelarp.org/events.json*', route => route.fulfill({ json: { data: live }, headers: { 'Access-Control-Allow-Origin': '*' } }))
  await page.goto(base)
  await page.waitForSelector('.season td a')
  expect(await page.locator('header nav').getByText('New Players', { exact: true }).count() === 1, 'The header must say New Players')
  expect(await page.locator('.season td a').count() === 1, 'Past and cancelled events must be hidden')
  expect((await page.textContent('.band')).includes('Live campaign'), 'Next event must come from the live feed')
  expect((await page.textContent('.band')).includes('tentative'), 'The next event must say when its date is tentative')
  await page.setViewportSize({ width: 1440, height: 900 })
  const below = () => page.$eval('#chapters', node => Math.round(node.getBoundingClientRect().top + scrollY))
  const before = await below()
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document)
    document.startViewTransition = change => { const run = start(change); window.opening = run.ready.then(() => document.getAnimations().some(a => a.effect.pseudoElement === '::view-transition-group(plan)'), error => error.message); return run }
  })
  await page.click('.plan-card')
  await page.waitForSelector('.planning .plan-event b')
  const opened = await page.evaluate(() => window.opening)
  expect(opened === true, `The card must grow into the pane: ${opened}`)
  expect(await below() === before, 'Opening the first event pane must not move the page below it')
  expect((await page.textContent('.plan-event')).includes('tentative'), 'Tentative dates must be marked')
  await page.click('[data-chapter=boise]')
  expect(page.url().endsWith('#plan/boise') && (await page.textContent('.plan-event')).includes('No dates yet'), 'A chapter without events must say so')
  await page.click('.plan-close')
  expect(await page.evaluate(() => window.opening) === true, 'The pane must shrink back into the card')
  await page.waitForSelector('.opening')

  for (const name of ['index.html', 'events.html']) {
    for (const [message, answer] of [['load our events', route => route.fulfill({ status: 503 })], ['no upcoming events', route => route.fulfill({ json: { data: [] }, headers: { 'Access-Control-Allow-Origin': '*' } })]]) {
      const down = await browser.newPage({ viewport: { width: 390, height: 900 } })
      await down.route('https://db.refugelarp.org/events.json*', answer)
      await down.goto(base + name)
      await down.waitForSelector('.no-events', { timeout: 3000 })
      expect((await down.textContent('.no-events p')).includes(message), `${name} must say: ${message}`)
      expect(await down.locator('.no-events a[href^="https://discord.gg/"]').count() === 7, `${name} must link to every chapter's Discord`)
      expect(!await down.locator('.season td a, .band:visible').count(), `${name} must not show old events`)
      expect(!await down.evaluate(() => document.documentElement.scrollWidth > innerWidth), `${name} message must fit`)
      if (name === 'index.html' && message === 'load our events') {
        await down.click('.plan-card')
        await down.waitForSelector('.planning .plan-event b')
        expect(!(await down.textContent('.plan-event')).includes('no upcoming events'), 'The pane must not claim a chapter has no events when they could not be loaded')
      }
      await down.close()
    }
  }
  await page.goto(`${base}player_information.html`)
  await page.click('.looks [data-look="None"]')
  expect(await page.locator('.species details:visible').count() === 1, 'The make-up filter must narrow species')
  await page.goto(`${base}first_event.html`)
  await page.locator('.pack input').first().check()
  await page.reload()
  expect(await page.locator('.pack input').first().isChecked(), 'Packed items must stay ticked')

  const slow = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  await slow.route('https://db.refugelarp.org/events.json*', async route => {
    await new Promise(done => setTimeout(done, 600))
    await route.fulfill({ json: { data: live }, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  await slow.addInitScript(() => { window.shifts = 0; new PerformanceObserver(list => list.getEntries().forEach(entry => { window.shifts += entry.value })).observe({ type: 'layout-shift', buffered: true }) })
  for (const name of ['index.html', 'events.html']) {
    await slow.goto(base + name)
    await slow.waitForSelector('.season td a')
    await slow.reload()
    await slow.waitForSelector('.season td a')
    await slow.waitForTimeout(800)
    const shifts = await slow.evaluate(() => window.shifts)
    expect(shifts < 0.005, `${name} must not jump when events arrive: ${shifts}`)
  }
  await browser.close()
  console.log(`PASS ${pages.length} pages`)
})().catch(error => { console.error(error); process.exit(1) })
