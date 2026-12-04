# graph-core

A graph model and its execution runtime: nodes, links, channels, sessions, scheduling, and the materialization of a JSON topology into a live graph. Nothing else: no numerics, no geometry code, no domain nodes.

| folder | content | state |
|---|---|---|
| [`node/`](node/) | the TypeScript package, [`@cyanmycelium/graph-core`](node/README.md) | published on npm |
| `c/` | the C and C++ implementation of the same model | not started |

Read [node/README.md](node/README.md) for the modules, the two entry points, the position contract and the origin of the code.

## Releasing

A `node-v*` tag publishes the TypeScript package to npm through [`.github/workflows/release-node.yml`](.github/workflows/release-node.yml), with npm trusted publishing and provenance. The tag must equal `node-v` plus the version in `node/package.json`.

## License

Apache-2.0. See [LICENSE](LICENSE).
