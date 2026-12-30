# Flappy-Ball RL

Small neural networks learn to fly between pipes by evolution, live in the browser. Watch a population climb ten levels, look inside the network that is flying, race four algorithms, and play against any generation.

Inspired by [this post from @TanayVasishtha](https://x.com/tanayvasishtha/status/1957363146240545216).

## Run it

Needs Node.js 24.15 or newer and pnpm. The pnpm version is pinned in `package.json`.

```bash
pnpm install
pnpm dev      # development server
pnpm check    # format, lint, types, build and tests
```

`pnpm format` and `pnpm lint:fix` use oxfmt and oxlint.

## Deployment

Every push to `main` is deployed to [flappy.ponytojas.dev](https://flappy.ponytojas.dev). The `Dockerfile` builds the site and serves it with nginx on port 80.

## How it learns

- **Network:** 5 inputs, 4 tanh neurons and 1 output, 29 weights in total. The inputs are height to the gap, fall speed, distance to the pipe, own height and gap speed. The agent jumps when the output is above zero.
- **Training:** every agent flies 3 courses of 20 pipes per generation. Courses are new each generation, so agents cannot memorise them.
- **Fitness:** pipes cleared, plus partial credit below 1 for progress and for how close the crash was to the gap. One more pipe always wins.
- **Champion:** the best agent of each generation flies 20 fixed test courses of 50 pipes that are never used for training. It replaces the champion only if it does better there.
- **Levels:** gaps get narrower and flight faster, then the pipes start to move. Agents move up when the best one averages 45 of 50 test pipes, confirmed on a second set of courses. A custom course has no levels.

| Algorithm              | Next generation                                                             |
| ---------------------- | --------------------------------------------------------------------------- |
| Genetic algorithm      | Keeps the top 5%, mixes tournament winners and mutates some weights         |
| Evolution strategy     | Keeps the top 20% and fills up with mutated copies                          |
| Differential evolution | Challenges half the agents with blends of others, on the same courses       |
| Particle swarm         | Moves each agent towards its own best network and the best one in the swarm |

Every algorithm flies the same number of agents on the same courses, so a race between them is fair. Level 10 is hard on purpose: most runs get there, but the best agents seen so far clear about 42 of its 50 pipes.

Training runs in a Web Worker. At normal speeds the page replays each generation exactly as it was trained. At Max, training runs ahead and the page shows its latest best agent.

The same seed and settings always produce the same training, at any speed. Some worlds are physically impossible, for example a strong jump with a narrow gap. The settings panel warns about them.

## Controls

- **Space:** start or pause training. In Play, flap.
- **Watch and Play** use the champion or the best agent of any generation since the page was loaded. Play remembers your best result on each level.
- **View** shows all agents, a map of where the network would jump, and turns on sound.
- **Network:** hover, tap or use the arrow keys on a neuron to see its sum. Hover a connection to see its weight.
- **Speed and View** apply immediately. The settings panel waits for **Apply and restart**, which can be undone.
- The best champion is saved in the browser. It can be exported and imported as JSON, or shared as a link that contains the whole network.

## Code

- `src/engine`: simulation, network, optimizers, trainer and levels, saved champions and links. No DOM or React, except `localStorage` in `persist.ts`.
- `src/app`: the training worker, the store that replays its generations, and the frame loop.
- `src/ui`: React components and canvas drawing.
- `tests/learning`: trains every algorithm and fails if it cannot reach level 4 or its agents cannot fly unseen courses.

## License

MIT
