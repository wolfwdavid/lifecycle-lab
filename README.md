# lifecycle-lab

A lab for measuring programs aimed at people, over an invented population, running in the browser. The page lists 12 invented programs and a sample of an invented population of 6,000 ids. Pick a program to read who qualified, who was reached and who was held out at random, then the outcome rate of each group, the difference with a 95% interval, and a verdict from the holdout. The data comes from a seeded generator in this repo and is pinned by a test; the measurement method is fixed by hand-computed tests. How often this method is right has not been measured yet. It was not checked with a screen reader or in browsers other than Chromium. All data is invented, and no program here was run at any organisation.

Live: https://wolfwdavid.github.io/lifecycle-lab/

## Run it

Needs Node 24 and pnpm.

```bash
pnpm install
pnpm dev
pnpm lint
pnpm check
pnpm test
pnpm test:e2e   # set E2E_PORT (for example E2E_PORT=4197) if port 4173 is taken
```

`pnpm test` runs the unit tests. `pnpm test:e2e` builds the site with the production base path and runs the browser test against a preview of that build, in Chromium. The first time, install the browser with `pnpm exec playwright install chromium`.

## Build

A hand-run base-path build in Git Bash on Windows: `MSYS_NO_PATHCONV=1 BASE_PATH=/lifecycle-lab pnpm build`

## License

MIT. See `LICENSE`.
