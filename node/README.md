# @cyanmycelium/graph-core

A graph model and its execution runtime: nodes, links, channels, sessions, scheduling, and the materialization of a JSON topology into a live graph. Nothing else: no numerics, no geometry, no domain nodes.

## Installation

```bash
npm install @cyanmycelium/graph-core
```

The package ships ES modules and CommonJS, and requires Node.js 20.11 or later when used directly in Node.js. Both formats expose the same two entry points; a process should load one format only, since each format has its own copy of the classes. It uses TypeScript legacy decorators (`@cloneable`): a project that declares its own `@cloneable` fields needs `experimentalDecorators` in its `tsconfig.json`.

## What is in the package

| module | what it holds |
|---|---|
| `graph` | the model: `GraphItem`, `GraphNode`, `GraphOLink`, `Graph`, the `Child` and `ApplyTo` structural relations, builders, the `@cloneable` contract behind `clone()` / `serialize()` / `deserialize()` |
| `events` | `Observable`, `PropertyChangedEventArgs`, used by the model |
| `execution` | the runtime: `RuntimeNode`, `Channel`, `RuntimeGraph`, `Session`, `Scheduler` (static, dynamic, async), control ports, `StartNode`, `StopNode`, `RuntimeGraphBuilder`, `NodeRegistry` and `LinkRegistry`, node signatures |
| `materialize` | `materializeSubGraphInto`: registries plus a JSON definition give a wired graph |

## Two entry points

| import | gives |
|---|---|
| `@cyanmycelium/graph-core` | everything: the model and the runtime |
| `@cyanmycelium/graph-core/graph` | the model alone (`graph`, `events` and the base types), with no scheduler, session or registry behind it |

The model imports nothing from the runtime, and a test keeps it so (`tests/graph/boundary.test.ts`). Both entries share one copy of every class: a `RuntimeNode` from the first is a `GraphNode` of the second. If the model is ever needed as a package of its own, extracting it is a move of files, and this package re-exports it.

Two runtime dependencies: `reflect-metadata`, used by `@cloneable` and `@runnableAffordance`, and `@spacexr/geometry`, which owns the types of a pose (`ICartesian3`, `IQuaternion`). The CommonJS build inlines the one function taken from `@spacexr/geometry`, which ships ES modules only.

## Pose: optional plain data, and two counters

A node may carry a pose, as plain data. Each field is optional, so a node with no place in space carries nothing:

```ts
import type { ICartesian3, IQuaternion } from "@spacexr/geometry"; // re-exported here

export interface IHasPosition { position?: ICartesian3 }
export interface IHasPose extends IHasPosition { orientation?: IQuaternion; scale?: ICartesian3 }
export interface INode extends IGraphItem, IHasPose { /* ... */ }
```

- The three fields are data. This package stores them, clones them and serializes them under the keys `position`, `orientation` and `scale`. It does no arithmetic on them: no matrix, no transform cache.
- The types are those of [`@spacexr/geometry`](https://www.npmjs.com/package/@spacexr/geometry). A node is its `IPose`, and with the `Child` relation (`GraphNode.parent`, `GraphNode.children`) its `IPosed`: `pose.worldMatrix(node)`, `pose.worldPosition(node)`, `pose.translate(node, offset)` apply to a node as it is. `ICartesian3` is also structurally identical to the one of `@spacexr/geodesy`.
- Reassigning a field fires `onPropertyChanged` with its name. Mutating a vector in place fires nothing.

### The extension point for a geometry layer

Whatever derives state from a pose (a matrix cache, a spatial index, a renderer) lives outside this package, and needs to know when to compute again. A node tells it with two counters:

```ts
export interface IFrameVersions {
    readonly poseVersion: number;  // the node's OWN pose changed
    readonly frameVersion: number; // its frame in the world may have changed
    touchPose(): void;             // declares a pose mutated in place
}
```

| event | `poseVersion` | `frameVersion` |
|---|---|---|
| `position`, `orientation` or `scale` reassigned, or deserialized | grows | grows, on the node and on every descendant |
| `touchPose()` | grows | grows, on the node and on every descendant |
| the node is attached, re-parented or detached (`Child` relation) | unchanged | grows, on the node and on every descendant |
| an ancestor's pose or parent changes | unchanged | grows |

A cache remembers the version it computed for and compares: nothing is called back, nothing is allocated.

```ts
import { pose, type Matrix4 } from "@spacexr/geometry";
import type { GraphNode } from "@cyanmycelium/graph-core";

const cache = new WeakMap<GraphNode, { version: number; matrix: Matrix4 }>();

export function worldMatrix(node: GraphNode): Matrix4 {
    const entry = cache.get(node);
    if (entry && entry.version === node.frameVersion) return entry.matrix;
    const matrix = pose.worldMatrix(node, entry?.matrix);
    cache.set(node, { version: node.frameVersion, matrix });
    return matrix;
}
```

A subclass that holds such state itself overrides `protected onFrameChanged()`, called each time its `frameVersion` grows.

## Metadata

Every graph item (node, link, graph) may carry `metadata`: a stable `name`, a `displayName`, a `description`, and the text an MCP client reads.

```ts
export interface IMcpGrammar { description?: string; instructions?: string }
export interface IMetadata {
    name?: string;                              // stable identifier, never translated
    displayName?: string;
    description?: string;
    grammar?: IMcpGrammar;                      // in the document's language
    grammars?: Record<string, IMcpGrammar>;     // optional translations: "fr", "fr-CA"
    extensions?: Record<string, unknown>;       // free additions, under prefixed keys
}
```

- Most documents need `grammar` only. A translation in `grammars` replaces `grammar` as a whole for its locale; lookup is the exact code, then the language without the region, then `grammar`.
- `metadata` is serialized, cloned and restored as a whole and as a deep copy: loading never merges a stored value into the live one, and a snapshot never shares objects with the item. A document without the key leaves the item's metadata as it is.

Everything about metadata is in `src/graph/graph.metadata.ts`, so every client reads, refuses and changes it the same way:

- `grammarFor(metadata, locale)`: the grammar for a locale, by the lookup above, never merged.
- `checkMetadata(value)`: one message per problem, `[]` when valid. `name` has no whitespace; a grammar holds only `description` and `instructions`, as text. `deserialize()` does not call it: a client checks what it is given before writing it.
- `updateMetadata(current, patch)`: a field given replaces that field as a whole, `null` removes it, absent fields are kept; `undefined` when nothing is left. No object is shared with the arguments.
- `METADATA_JSON_SCHEMA` and `MCP_GRAMMAR_JSON_SCHEMA`: the JSON Schema of the two interfaces, for MCP tool schemas.

## Session state of a host

`ISession` is an interface, and it is open: a host that binds state to a session (a scene, a clock, a logger) declares the field by declaration merging, and writes it on the session object. The runtime never reads it, and every session qualifies, including the inner session this package creates for a nested graph.

```ts
declare module "@cyanmycelium/graph-core" {
    interface ISession { scene?: MyScene }
    interface Session { scene?: MyScene }
}
```

## Origin

The code was extracted in December 2026 from the `core` package of SpikyPanda, by its author, and is released here under the Apache-2.0 license. SpikyPanda stays the source of the numerics, the simulation layer and the domain nodes. What changed on the way:

| in SpikyPanda Core | here |
|---|---|
| `INode extends IHasTransform`: position, orientation, scale, parent frame, cached local and world matrices | `INode extends IHasPose`: position, orientation and scale as plain data; the `Child` relation is kept; the matrices and their cache are gone, replaced by `poseVersion` and `frameVersion` for a geometry layer to cache against |
| `position` typed `ICartesian` (2D, 3D or 4D), from Core's own geometry module | `position` typed `ICartesian3`, from `@spacexr/geometry` |
| `ISession.sceneStateView` (gravity, atmosphere, scene frame) | removed: a simulation layer declares it on the open `ISession` (see above) |
| `IUnitExpectation` imported from the units module | declared here, as the plain record it is; no unit conversion |
| relative imports without extension | explicit `.js` extensions (ESM) |
| `NodeRegistry`, `LinkRegistry` and node signatures in the `graph` module | in the `execution` module: they are written against runtime types |
| optional interface members typed `T` | also accept `undefined` explicitly, so a project compiled with `exactOptionalPropertyTypes` can assign the classes to their interfaces |

Everything else is the same code: a program written against the graph and execution modules of SpikyPanda Core moves to this package by changing the name of the package it imports. Since its version 1.1, SpikyPanda Core itself is built on this package: it re-exports the model and the runtime, and keeps its transform tree as functions over the pose data.

## Known defects, inherited

Three tests fail here exactly as they fail in the source repository, on delayed and disabled channels. They are marked `test.fails`, so the suite goes red the day one of them is fixed:

- a disabled channel still gates its consumer in dynamic mode;
- re-seeding a delayed channel at reset overflows its buffer (capacity 1);
- a cycle broken by a delayed channel overflows the same way in static mode.

## Development

```bash
npm install
npm run check     # typecheck, tests, build
```

## License

Apache-2.0. See [LICENSE](LICENSE).
