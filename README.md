# TI4 Companion

An unofficial, lightweight web app for one shared tablet or laptop at the table during a Twilight Imperium 4th Edition game. It keeps track of the round, the speaker, strategy card picks, the action-phase turn order and the steps at the end of each round, so the players don't have to.

Supports the base game, Prophecy of Kings and Thunder's Edge, including its Twilight's Fall game mode, for 3–8 players.

For the full description of goals, rules, use cases and requirements, see [docs/requirements.md](docs/requirements.md). Changes between versions are listed in [CHANGELOG.md](CHANGELOG.md).

## Features

- **Setup:** edition, number of players, and each player's name, faction and color in clockwise seating order, plus the starting speaker. Factions can be searched by name.
- **Strategy phase:** shows who is on the clock, starting with the speaker and going clockwise. With 3–4 players everyone picks two cards. Unpicked cards collect trade goods. If Naalu is in the game, the "0" token holder is confirmed before the action phase.
- **Action phase:** turn order by initiative (lowest card; the 0 token goes first). *End turn* moves to the next player who hasn't passed. Each strategy card can be marked as used, and *Pass* is only allowed once all of a player's cards are used. Using Politics asks for the new speaker.
- **Status and agenda phases:** step-by-step checklists with scoring and voting order. The agenda phase runs only once the custodians token has been removed from Mecatol Rex (a toggle in the header).
- **Twilight's Fall:** own factions with fixed colors and own strategy cards. Using Tyrannus asks for the new speaker and the new tyrant. The benediction phase replaces the agenda phase and runs only if there is a tyrant. Any player can hold the "0" token.
- **Always visible:** round, phase, speaker, and the player order with colors, factions, strategy cards and whether each card was used.
- **Undo and redo:** the header buttons name the step they revert or re-apply ("Undo: Cara picked Politics"). Keyboard: Ctrl/Cmd+Z to undo, Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y to redo.
- **Log:** the *Log* button in the header switches between the game and a list of every action with its date and time, including undo and redo. *Download* saves it as a text file.
- **Times:** measured in the background and shown only in the *Times* tab of the log: how long each player was on the clock in the strategy and action phases, plus agenda, status and other time. The *Pause* button in the header stops the timing. After more than 10 minutes with the app closed or the device asleep, the app asks whether that time counts.
- **Autosave:** the game, its undo history, its log and its times are saved on the device after every change. Reloading or closing the app resumes where you left off. *New game* discards the save.
- **Offline:** can be installed to the home screen and works without internet.

## Using it on a tablet

Open the app's web address once on the tablet, then choose **Add to Home Screen** (Safari) or **Install app** (Chrome). The app then starts from its own icon, full screen, and works offline. Installed copies update themselves; the version and build shown at the bottom of the screen tell you which one is running.

The game is saved in that browser on that device only.

## Development

Requires Node.js 20 or newer.

```bash
npm install
```

Start a development server with live reload:

```bash
npm run dev
```

Run the tests:

```bash
npm test
```

Build the production site into `dist/`:

```bash
npm run build
```

Serve the built site, also to other devices on the local network:

```bash
npx vite preview --host
```

### Project layout

- `src/data/`: game data: editions, factions, colors, strategy cards, checklist steps.
- `src/game/`: game logic (reducer, selectors, undo/redo history, log, clock, storage), with unit tests.
- `src/ui/`: Preact components.
- `docs/requirements.md`: goals, rules, use cases and requirements.

## Hosting on GitHub Pages

`.github/workflows/deploy.yml` runs the tests and the build on every pull request, every push to `main` and every release. Only a release is published to GitHub Pages; merging to `main` does not change the live app.

One-time setup in the repository settings:

1. Under **Pages → Build and deployment**, set **Source** to **GitHub Actions**.
2. Under **Environments → github-pages → Deployment branches and tags**, add a rule of type **Tag** with the pattern `v*`. Without it, GitHub refuses to publish a release. Then remove the rule for `main`, so that nothing can be published from there.

The app is then available at `https://<owner>.github.io/ti4-companion/`.

The build uses relative paths, so `dist/` can also be served from any other static host.

## Releasing

The version is set in `package.json` and follows Semantic Versioning: before 1.0, a **minor** bump means new features or a change to the save format, and a **patch** bump means fixes only. A test fails if the version has no section in `CHANGELOG.md`.

1. While working, list each change under `## [Unreleased]` in `CHANGELOG.md`.
2. To release, bump the version:

   ```bash
   npm version minor --no-git-tag-version
   ```

   Then rename `## [Unreleased]` to `## [x.y.z] - YYYY-MM-DD`, add a new empty `## [Unreleased]` above it, and update the links at the bottom of the changelog.
3. Merge to `main`. The live app does not change yet.
4. On GitHub, create a release from `main` with the new tag `vx.y.z` and publish it. This publishes the app to GitHub Pages. Pushing only a tag, or publishing a pre-release, does not.

If the tag does not match the version in `package.json`, or the tests fail, nothing is published and the live app stays as it was.

## Known limitations

- The Thunder's Edge faction names have not yet been checked against the official rulebook.
- Victory points and objectives are not tracked.
- Everything during a player's turn counts as that player's time, including other players resolving a strategy card's secondary ability. After a wrong tap, the seconds until the undo stay with the player who was shown on the clock.
- There are no time limits or warnings, and times cannot be corrected by hand.

## Disclaimer

This is an unofficial, fan-made project. It is not affiliated with, sponsored by or endorsed by Fantasy Flight Games or Asmodee. *Twilight Imperium* and the names of its expansions, factions and cards belong to their respective owners and are used only to describe what the app works with. The app contains no official artwork, logos or card texts.
