// Runs before the page is drawn. The banner and calendar start at the heights they had last time,
// so the page does not jump when events arrive. site.js saves the heights.
try {
  const heights = JSON.parse(localStorage.getItem(`event-heights-${innerWidth}`)) || []
  ;['--held-banner', '--held-calendar'].forEach((name, i) => {
    if (heights[i]) document.documentElement.style.setProperty(name, `${heights[i]}px`)
  })
} catch { /* Storage is off, so the usual heights apply. */ }
