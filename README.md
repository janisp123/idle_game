# The Long Vigil · Idle Game

**[Play the guest archive on GitHub Pages](https://janisp123.github.io/idle_game/play/)**

The Long Vigil was my first attempt at building an idle RPG with AI. As the game grew, a small change to combat could mean untangling several other systems. I learned to keep the rules, saves and interface separate. Starting fresh was faster than pulling the old code apart, so I moved on to **[Idle Age](https://idle-age.apps.paegle.dev/)**.

I’ve kept this version playable. It starts as a guest and saves progress in this browser on this device. Clearing site data removes the save. There’s no sign-in, cloud sync or transfer from the old server.

![Gladiator striking a shield with a two-handed sword](site/assets/gladiator-shield-clash.png)

## The game

Build a party, choose equipment and watch your fighters battle automatically. The [mechanics handbook](docs/mechanics/README.md) and [changelog](docs/CHANGELOG.md) cover the project’s history, including features outside the archived build.

## Project note

I’m keeping the original game and my notes here as a record of what I tried and learned. This project is no longer being developed as an account-based game.

## Open engineering library

The repository also hosts a public collection of research, examples and practical lessons from building browser games. Some techniques are useful as general references even when they are not chosen for Idle Game.

| Resource | What it covers |
| --- | --- |
| [Engineering research](docs/RESEARCH_LIBRARY.md) | Topics and evidence for browser-game development |
| [Implementation examples](docs/USEFUL_EXAMPLES.md) | Algorithms, trade-offs and reusable patterns |
| [Mechanics handbook](docs/mechanics/README.md) | Historical implemented rules and tuning references |
| [Design notes](docs/BRAINSTORM.md) | Explorations and possibilities, not commitments |
| [Owner decisions](docs/DECISIONS.md) | Agreed project direction and boundaries |
| [Task history](docs/TD_LIST.md) | Work tracked during development |
| [Working checkpoint](docs/WORK_CHECKPOINT.md) | Historical progress and limitations |
| [Changelog](docs/CHANGELOG.md) | Completed changes and supporting evidence |

## Development and contributions

The `site/` directory contains the website and browser game source. The playable archive uses an earlier GitHub Pages release.

For project procedures, see [AGENTS.md](AGENTS.md) and the [agent protocol](docs/AGENT_PROTOCOL.md). Research notes are not authorization to implement features.

## License

The project's original code is released under the [MIT License](LICENSE.md). Any third-party materials, if incorporated, remain subject to their applicable terms.
