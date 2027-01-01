# graph-core

A graph model, its execution runtime, and what a node declares for the studio. Nothing else: no numerics, no geometry code, no domain nodes.

| folder | content | state |
|---|---|---|
| [`node/packages/graph-core`](node/packages/graph-core) | [`@cyanmycelium/graph-core`](node/packages/graph-core/README.md): the model | published on npm up to 0.6.0 (model and runtime); 0.7.0 not published |
| [`node/packages/graph-runtime`](node/packages/graph-runtime) | [`@cyanmycelium/graph-runtime`](node/packages/graph-runtime/README.md): the execution runtime | 0.7.0 not published |
| [`node/packages/graph-node-authoring`](node/packages/graph-node-authoring) | [`@cyanmycelium/graph-node-authoring`](node/packages/graph-node-authoring/README.md): editor declarations, units, link ontology | 0.7.0 not published |
| `c/` | the C and C++ implementation of the same model | not started |

`node/` is an npm workspace: `npm install` then `npm run check` there type-checks, tests and builds the three packages in dependency order. The runtime depends on the model, and authoring on both; the model depends on neither.

## Releasing

A `node-v*` tag publishes the packages to npm through [`.github/workflows/release-node.yml`](.github/workflows/release-node.yml), with npm trusted publishing and provenance, in dependency order. The tag must equal `node-v` plus the version in `node/packages/graph-core/package.json`. A package whose version is already on npm, or which is private, is skipped. Each package needs its own trusted publisher on npmjs.com before its first publication.

## License

Apache-2.0. See [LICENSE](LICENSE).
