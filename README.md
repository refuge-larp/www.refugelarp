# www.refugelarp

Source for the national website at https://refugelarp.org. Static HTML, CSS and JavaScript with no build step.

## Publishing

1. Merge your change to `main`. The preview at https://refuge-larp.github.io/www.refugelarp/ updates by itself.
2. Look at the preview.
3. Publish a release (Releases, "Draft a new release", new tag such as `v5.0`, "Publish release"). The `Check and publish` action runs the page checks, then uploads the release to `refugelarp.org`.

The upload never deletes files on the server, so the `forum` folder and older images stay. It makes no backup. To undo a bad release, revert the change, merge, and publish a new release.

The action needs the `DREAMHOST_SSH_KEY` secret in the `dreamhost` environment.

To upload from your own computer instead, run the script without `--go` to preview, then with it. It publishes what is on `origin/main` and first copies the server folder to `~/refugelarp-backups/`.

```
scripts/publish-dreamhost.sh USER@SERVER.dreamhost.com:refugelarp.org
scripts/publish-dreamhost.sh USER@SERVER.dreamhost.com:refugelarp.org --go
```

## Working on the site

Serve the folder with `python3 -m http.server 8799 --bind 127.0.0.1` and open http://127.0.0.1:8799/.

- `halo/` holds the styles shared with the Refuge Database. `site.css` holds this site's own layout.
- Events are read from `https://db.refugelarp.org/events.json`. When it cannot be reached, the page says so and links to each chapter's Discord.
- Rulebooks and species packets are in `documents/`.
- `test/check.cjs` opens every page at 320, 390 and 1440px and checks links, images, events and the interactive parts. With Playwright installed and the folder served on port 8799, run `node test/check.cjs`.

Event photographs come from the original national website. The Refuge Technology Committee Chairperson confirmed this and permitted use of the added photograph depicting them. This records permission for this site, not a blanket license for third-party reuse.
