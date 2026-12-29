# Playing with others: how it works

One Cloudflare Worker serves the built game and everything under `/api`. The game itself never needs it: with no
server or no connection every single-player feature still works, and the online ones say why they cannot.

| Part | Lives in | Why there |
|---|---|---|
| Daily leaderboard | one Durable Object per day | replaying a game takes more than the 10 ms an ordinary free request may use |
| Races | one Durable Object per room | players of one room must meet in one place |
| Anonymous counts | one Durable Object for all of them | a small table of totals, read by `/admin` |

## Rules

**Challenge links** carry the board (shape, size, mines, seed, first cube) and the time to beat after the `#`, so they
never reach a server. The seed only means something to one version of the generator: `core/version.ts` and a unit test
with known boards guard that. Times in links are the sender's word.

**Daily leaderboard.** The first try counts, without hints, take-backs or moves made on a number. The server notes when a try begins, replays
every move at the end, and ranks the longer of two times: the one in the moves and the one on its own clock (less 4
seconds for slow connections). Pauses count. Moves that
claim more time than has really passed are refused, as are ones faster than 70 ms each. This stops made-up times and
thinking while the clock is stopped. It does
not stop a program that plays, or someone who plays offline first; the owner can remove a name, or the time with it, at `/admin`. Entries without a name are
ranked as "No name". A day's board is deleted after 60 days.

**Races.** 2 to 4 players, same board, same first cube. A mine costs 10 seconds, then the move is taken back. No hints.
The server applies every move itself and decides who finished when. Whoever loses their connection has 25 seconds to
come back. A room closes after 20 idle minutes.

**Progress** stays in the player's browser. There are no accounts, and no database beside the Durable Objects above.

**Anonymous counts** are counters, not events: "Tuesday, medium block, touch: 14 started, 6 won". No identifier, no
address, no cookie. For where a visit came from, the browser sends the name of the website, never
the page (`src/online/source.ts`). Off with one switch, and off by itself when the browser asks not to be tracked. Browsers
driven by a program are not counted, nor is one where the owner has switched counting off at `/admin`. A day in the counts
starts at midnight UTC. Time played is counted second by second while a game is on screen, not paused, and touched in the last
minute, so lost and unfinished games are in it and a forgotten tab is not.

## The owner's page

`/admin` shows the counts and the leaderboards. It lives in `src/admin`, apart from the game: `vite.admin.ts` builds it into the
same `dist` afterwards, as `admin.html` and `desk/`, so the game's files and the list its service worker keeps do not change.
`src/admin/wire.ts` is what page and server say to each other, `src/admin/figures.ts` all the arithmetic, with tests.

The key is typed once. The server answers with a cookie that scripts cannot read, good for 30 days on that browser and signed with the
key itself. So a new key locks every browser out at once, and there is no list of sign-ins anywhere. "Lock" only removes
the cookie from the browser it is pressed in. Scripts send the key in an `x-admin-key` header instead, along with an `origin`
header, as every request that is not a plain GET needs one. Guessing stops at 60 tries a minute per address.

## Running it

`npm run preview` builds nothing; it serves `dist` with the whole server on http://localhost:4199.
`npm run dev` does the same with live reload on http://localhost:5173.
For `/admin` on your own machine, put `ADMIN_KEY=` and any 12 characters or more in `.dev.vars`, which git ignores.

## Putting it online

The game lives at https://mastermine.fun, a domain in the same Cloudflare account. `wrangler.jsonc` ties the two together,
and Cloudflare makes the DNS record and the certificate. On a new computer, once: `npx wrangler login`. Then, each time:

```bash
npm run deploy
```

`npx wrangler secret put ADMIN_KEY` changes the key of `/admin` (12 characters or more), and signs every browser out.

Cloudflare adds its own analytics script to pages of a new domain. `no-transform` in `public/_headers` and
`server/admin.ts` keeps it out, as the privacy page promises.

`"homepage"` in `package.json` is the address shared links use for their picture. `node scripts/share-image.mjs` draws that
picture again, from the game, when its look changes.

Progress is kept by the browser, per address, and does not move along. So there is one address, and it should stay.
Raise `BOARD_VERSION` in `src/core/version.ts` whenever the generator changes, or old links and the daily will disagree
about where the mines are. A unit test fails when that is forgotten.
