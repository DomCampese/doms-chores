# Chores

A chore board for households at <https://chores.domcampese.com/>. Each house has
its own password and its own board. Everyone in a house signs in with its password
and picks their name once on each device. Anyone can
add, edit, claim and finish chores.

| Part | Where it runs | Code |
|---|---|---|
| Site (Vite, Preact) | GitHub Pages | `src/` |
| API (Hono) | Cloudflare Worker | `worker/` |
| Data | Cloudflare D1 | `migrations/` |
| Live updates | Cloudflare Durable Object | `worker/live.ts` |

`shared/` holds the scoring and validation rules both sides use. It
imports no libraries, so it does not depend on this stack. All SQL is in
`worker/store.ts` and `worker/rateLimit.ts`.

`dates.ts`, `Dialog.tsx`, `Confetti.tsx`, `topStrip.ts`, `auth.ts` and
`rateLimit.ts` started as copies from
[doms-calendar](https://github.com/DomCampese/doms-calendar). Check whether a
security fix in one repository applies to the other.

An open page reloads itself when a new version is deployed, unless someone is
using it (`src/autoUpdate.ts`, the same file as in the calendar). The bottom of the
page shows the version in `package.json`.

Phones answer the main buttons with a tick (`src/haptic.ts`, the same file as in
the calendar). On an iPhone this uses a side effect of Safari's switch, so an iOS update
can stop it. The buttons work the same without it.

A change is announced over a WebSocket to every open board, which then loads the
board again. Boards also load every 30 seconds in case a socket is cut off.

## Rules

- **A chore gains 2 points for each day it waits.** The count stops when someone
  claims it, so holding on to a chore earns nothing.
- **A chore can be done as soon as it is added, and happens once.** The `every_days` and `weekday` columns are left from
  repeating chores, which were removed. Nothing reads them. Chores that were given
  a later day before that was removed wait under **Coming up**.
- **A streak is the days in a row someone finished a chore.** Any chore keeps it
  going, and it carries over from week to week. The flame is out until they finish
  one that day. A missed day starts it over.
- **Weeks start on Monday at midnight in New York.** Scores start from zero. The
  winner has a crown for the next week, and ties share it.
- **To do is ordered by points until someone drags a chore.** Hold a chore to drag
  it. It keeps its place, and so do the chores above it if the order by points would
  move them. The rest follow by points. The order is shared.
- **Suggestions come from what the house did before** (`shared/suggestions.ts`). The
  usual gap between two times is the median of the last six. A chore done once is
  suggested after a week. Skipping hides it for the week, and for good after
  enough skips, until someone does it again. Names have to match.
- **A label is only for organizing.** It changes no points and no order. Labels in use
  are offered again, the most used first, and a suggestion keeps the last one. The
  picker works like the one for people in the calendar.
- **Filtering by a label changes only your own screen.** It covers the columns and the
  suggestions, not the scores. The label is in the address, so a shared link opens
  the same view after the password. Chores cannot be dragged while filtered,
  because the order is shared. Screens at least 600 px wide show the labels as
  buttons, and the ones that do not fit are under More.
- **The password decides which house someone enters.** Houses share nothing: each has
  its own database, sessions and live updates (`worker/houses.ts`).
- **A house can have labels or streaks turned off** (`features` in `worker/houses.ts`).
  That only hides them, so turning one back on shows what was there. Name a new flag
  after what it does, and remove it once every house has the same setting.
- **The bar at the top is the race and the goal.** Each block is one person's
  points. Together they fill the goal.
- **A new goal applies from this week on.** Past weeks keep the goal they had.
- **Undo gives the chore back to whoever finished it.** It works until the week
  ends. If someone claimed the chore since, only the points are taken back.
- **Removing a roommate frees the chores they claimed.** Adding the same name
  again brings back their points.
- **Everyone sees every idea, and anyone can delete one.** The light bulb opens
  the list. An address can send 30 an hour.
- **Names are not checked.** Anyone with the password can pick any name.
- **Ten wrong passwords in 15 minutes block an address.**

## Deploying

Every push to `main` tests and deploys. It needs these repository secrets:

| Secret | Value |
|---|---|
| `CLOUDFLARE_API_TOKEN` | A token that can edit Workers and D1 |
| `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account's id |
| `HOUSE_PASSWORD` | The first house's password |
| `HOUSE_PASSWORD_2` | The second house's password, different from the first |
| `JWT_SECRET` | At least 32 random characters, different from the calendar's |

To change a password, change its secret and run the **Deploy** workflow again.
Everyone in that house is signed out.

To add a house, give it the next number everywhere the second one appears: search
for `DB_2`, `HOUSE_PASSWORD_2` and `doms-chores-2`. Add its password as a secret
before pushing. The deploy creates the database.

## Running it locally

```bash
npm install
cp .dev.vars.example .dev.vars
npm run dev:api   # in one terminal
npm run dev       # in another
```

The local passwords are in `.dev.vars`. `npm run check` checks types and
`npm test` runs the tests.
