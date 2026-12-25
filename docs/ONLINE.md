# Playing with others: how it works

One Cloudflare Worker serves the built game and everything under `/api`. The game itself never needs it: with no
server or no connection every single-player feature still works, and the online ones say why they cannot.

| Part | Lives in | Why there |
|---|---|---|
| Daily leaderboard | one Durable Object per day | replaying a game takes more than the 10 ms an ordinary free request may use |
| Races | one Durable Object per room | players of one room must meet in one place |
| Accounts, synced progress, anonymous counts | D1 | small tables, queried across players |

## Rules

**Challenge links** carry the board (shape, size, mines, seed, first cube) and the time to beat after the `#`, so they
never reach a server. The seed only means something to one version of the generator: `core/version.ts` and a unit test
with known boards guard that. Times in links are the sender's word.

**Daily leaderboard.** The first try counts, without hints or take-backs. The server notes when a try begins, replays
every move at the end, and ranks the longer of two times: the one in the moves and the one on its own clock (less 4
seconds for slow connections). Pauses count. This stops made-up times and thinking while the clock is stopped. It does
not stop a program that plays, or someone who plays offline first; a name can be removed by the owner.

**Races.** 2 to 4 players, same board, same first cube. A mine costs 10 seconds, then the move is taken back. No hints.
The server applies every move itself and decides who finished when.

**Accounts** are passkeys: no email, no password, nothing to leak. Every device uploads only its own log. The game adds
them up, so two devices can never overwrite each other.

**Anonymous counts** are counters, not events: "Tuesday, medium block, touch: 14 started, 6 won". No identifier, no
address, no cookie. Off with one switch, and off by itself when the browser asks not to be tracked.
