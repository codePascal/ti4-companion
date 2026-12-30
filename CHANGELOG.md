# Changelog

All notable changes to this project are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Before 1.0, a **minor** bump means new features or a change to the save format, and a **patch** bump means fixes only.

## [Unreleased]

### Added

- **Twilight's Fall**: the game mode from Thunder's Edge can be chosen as an edition, with its eight factions in their fixed colors and its own strategy cards. Using Tyrannus asks for the new speaker and then the new tyrant. The benediction phase replaces the agenda phase and is skipped while there is no tyrant. The "0" token can go to any player, who keeps it in the following rounds.
- **Times**: the app measures in the background how long each player is on the clock in the strategy and action phases. The *Log* view has a new *Times* tab with the times per player, the agenda (or benediction), status and other time, and the total. The downloaded log ends with the same times.
- **Pause**: a button in the header stops the timing and covers the game until it is resumed. If the app was closed or the device asleep for more than 10 minutes without a pause, the app asks whether that time counts.

### Changed

- The save format is now version 4. Existing games still load; their times start at zero.
- The custodians checkbox in the header now reads *Custodians gone*, to make room for the pause button.

## [0.3.0] - 2026-12-29

### Added

- A note at the bottom of the screen and in the README that this is an unofficial fan project, not affiliated with the publisher of the game.

### Changed

- **New name**: the app is now called *TI4 Companion* everywhere, and the repository is now `ti4-companion`. This also changes the app's web address: installed copies from the old address no longer update and need to be installed again from the new one.

## [0.2.0] - 2026-12-29

### Added

- **Game log**: a *Log* button in the header switches between the game and a list of every action with its date, time, round and phase, newest first. Undo and redo are logged too, and nothing is removed until a new game is started. The log is saved with the game and can be downloaded as a text file.
- **Faction search**: typing in the faction field during game setup narrows down the list. Capitals, punctuation and word order do not matter.

### Changed

- The save format is now version 3. Existing games still load; their log starts empty.
- The Naalu "0" token holder is only asked for when Naalu is in the game.

### Fixed

- Closing the *Change speaker* dialog without choosing a different speaker no longer adds an undo step.

## [0.1.0] - 2026-12-20

First release.

### Added

- **Game setup**: edition (Vanilla, Prophecy of Kings, Thunder's Edge), 3–6 or 3–8 players, names, factions and colors in clockwise seating order, starting speaker. Choosing a color another player has swaps the two.
- **Strategy phase**: picks start with the speaker and go clockwise, with two cards each for 3–4 players. Unpicked cards collect trade goods. The Naalu "0" token holder is set before the action phase.
- **Action phase**: turn order by initiative (lowest card; the 0 token goes first). *End turn* skips players who have passed. Each strategy card has a "used" toggle. *Pass* is only allowed once all of a player's cards are used. Using Politics asks for the new speaker.
- **Status and agenda phases**: step-by-step checklists with scoring and voting order. The agenda phase runs only once the custodians token is removed from Mecatol Rex.
- **Always visible**: round, phase, speaker, and the player order with colors, factions, strategy cards and whether each card was used.
- **Autosave**: the game is saved in the browser after every change, and a reload resumes it.
- **Undo/redo**: up to 100 labelled steps. Keyboard shortcuts are Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and Ctrl/Cmd+Y. The history is saved with the game.
- Installable app (PWA) that works offline.
- GitHub Pages deployment with tests on every pull request.
- App version and build commit shown at the bottom of the screen.

### Known issues

- The Thunder's Edge faction names have not been checked against the official rulebook yet.

[Unreleased]: https://github.com/codePascal/ti4-companion/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/codePascal/ti4-companion/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/codePascal/ti4-companion/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/codePascal/ti4-companion/releases/tag/v0.1.0
