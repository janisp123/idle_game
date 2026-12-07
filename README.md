# The Long Vigil · Idle Game

*An independent fantasy idle RPG and open browser-game engineering project.*

The Long Vigil is an evolving fantasy world built around automatic combat, character development and tactical choices. Build your group, discover your strengths and progress at your own pace.

**This project is actively evolving.** Mechanics, content, visuals and long-term plans may change as ideas are tested. The current build is an experiment, not a promise of a fixed final feature set.

![Gladiator striking a shield with a two-handed sword](site/assets/gladiator-shield-clash.png)

## Play The Long Vigil

**[Play the live game](https://idlegame.paegle.dev/)** on desktop or mobile. Play as a guest, or sign in for cross-device saves.

### Separate browser-only alpha

- **[Play the GitHub Pages alpha](https://janisp123.github.io/idle_game/play/)**
- **[Visit the project website](https://janisp123.github.io/idle_game/)**

The GitHub Pages build is an experimental test build. Expect changes, rough edges and ongoing balancing. Progress is stored **locally in your browser** and alpha saves may be reset; there are no online accounts, multiplayer or cross-device save synchronization. This is not a production-ready game.

## Why this hosting

I deployed simpler browser games first to learn HTTPS hosting and repeatable releases. The live edition of The Long Vigil uses the VPS for accounts and cross-device saves; the static GitHub Pages alpha can still be tried separately. [Portfolio hosting choices](https://github.com/janisp123#why-i-host-projects-differently).

## The game

The goal is a fantasy idle RPG with meaningful specialization, strategic group building, rewarding progression and battles where different strengths matter in different situations. Combat should reward planning rather than constant attention, and time away should remain part of the experience.

The design draws inspiration from classic fantasy MMORPGs while developing its own identity, world and mechanics. Features, balance and presentation will evolve. For current implementation details, see the [mechanics handbook](docs/mechanics/README.md) and [changelog](docs/CHANGELOG.md).

## A Hobby, Not a Business

The Long Vigil is my first game and a personal hobby project, not a business model. I started it to learn more about coding and game development, explore new ideas and create something enjoyable.

My hope is to eventually turn it into a full-fledged game with reliable servers and a stable experience. If the project ever generates enough income to help cover hosting and development costs, that would help make this possible.

Development may be slow or irregular. Bugs, balance issues, unfinished features and loss of progress are possible. I cannot guarantee uninterrupted availability, preservation of progress or regular updates.

Constructive feedback is always welcome. Please remember that I develop this project in my free time.

## Open engineering library

The repository also hosts a public collection of research, examples and practical lessons from building browser games. Some techniques are useful as general references even when they are not chosen for Idle Game.

| Resource | What it covers |
| --- | --- |
| [Engineering research](docs/RESEARCH_LIBRARY.md) | Topics and evidence for browser-game development |
| [Implementation examples](docs/USEFUL_EXAMPLES.md) | Algorithms, trade-offs and reusable patterns |
| [Mechanics handbook](docs/mechanics/README.md) | Current implemented rules and tuning references |
| [Design notes](docs/BRAINSTORM.md) | Explorations and possibilities, not commitments |
| [Owner decisions](docs/DECISIONS.md) | Agreed project direction and boundaries |
| [Active tasks](docs/TD_LIST.md) | Work currently tracked for development |
| [Working checkpoint](docs/WORK_CHECKPOINT.md) | Verified progress, limitations and handoffs |
| [Changelog](docs/CHANGELOG.md) | Completed changes and supporting evidence |

## Development and contributions

The source for the public website and browser alpha lives in `site/`. Changes are developed through reviewed pull requests with automated checks; the public site is deployed with GitHub Pages.

For project procedures, see [AGENTS.md](AGENTS.md) and the [agent protocol](docs/AGENT_PROTOCOL.md). Research notes are not authorization to implement features. The game is an ongoing hobby project, not a commercial launch announcement.

## License

The project's original code is released under the [MIT License](LICENSE.md). Any third-party materials, if incorporated, remain subject to their applicable terms.
