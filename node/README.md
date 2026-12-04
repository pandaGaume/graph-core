# @cyanmycelium/graph-core

A graph model and its execution runtime: nodes, links, channels, sessions, scheduling, and the materialization of a JSON topology into a live graph. Nothing else: no numerics, no geometry, no domain nodes.

## Installation

```bash
npm install @cyanmycelium/graph-core
```

The package is ESM and requires Node.js 20.11 or later when used directly in Node.js. It uses TypeScript legacy decorators (`@cloneable`): a project that declares its own `@cloneable` fields needs `experimentalDecorators` in its `tsconfig.json`.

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

Two runtime dependencies: `reflect-metadata`, used by `@cloneable` and `@runnableAffordance`, and `@spacexr/geometry`, which owns the `ICartesian3` type of a position.

## Position: one optional `ICartesian3`

A node may carry a position, and that is the whole spatial contract of this package:

```ts
import type { ICartesian3 } from "@spacexr/geometry"; // { x: number; y: number; z: number }, re-exported here

export interface IHasPosition { position?: ICartesian3 }
export interface INode extends IGraphItem, IHasPosition { /* ... */ }
```

- `position` is plain data. It is optional, so a node with no place in space carries nothing.
- `ICartesian3` and its guard `isCartesian3` are those of [`@spacexr/geometry`](https://www.npmjs.com/package/@spacexr/geometry), re-exported. The type is also structurally identical to the one of `@spacexr/geodesy`, so a geodetic result is a position as it is.
- This package composes no matrix, holds no orientation or scale, and caches no transform. `@spacexr/geometry` reads `position`, and the `Child` relation (`GraphNode.parent`, `GraphNode.children`) when it needs a hierarchy, and computes the rest outside the graph: a node is an `IPosed` as it is, so `pose.worldPosition(node)`, `pose.translate(node, offset)` and `pose.setWorldPosition(node, world)` apply to it.
- Reassigning `position` fires `onPropertyChanged` with the name `"position"`: that is the hook for anything that derives state from it. Mutating the vector in place fires nothing.
- `position` is `@cloneable`: it goes through `clone()`, `serialize()` and `deserialize()` under the key `position`.

## Origin

The code was extracted in December 2026 from the `core` package of SpikyPanda, by its author, and is released here under the Apache-2.0 license. SpikyPanda stays the source of the numerics, the simulation layer and the domain nodes. What changed on the way:

| in SpikyPanda Core | here |
|---|---|
| `INode extends IHasTransform`: position, orientation, scale, parent frame, cached local and world matrices | `INode extends IHasPosition`: one optional `ICartesian3`; the `Child` relation is kept, the matrices are gone |
| `position` typed `ICartesian` (2D, 3D or 4D), from Core's own geometry module | `position` typed `ICartesian3`, from `@spacexr/geometry` |
| `ISession.sceneStateView` (gravity, atmosphere, scene frame) | removed: it belongs to a simulation layer built on top |
| `IUnitExpectation` imported from the units module | declared here, as the plain record it is; no unit conversion |
| relative imports without extension | explicit `.js` extensions (ESM) |
| `NodeRegistry`, `LinkRegistry` and node signatures in the `graph` module | in the `execution` module: they are written against runtime types |
| optional interface members typed `T` | also accept `undefined` explicitly, so a project compiled with `exactOptionalPropertyTypes` can assign the classes to their interfaces |

Everything else is the same code: a program written against the graph and execution modules of SpikyPanda Core moves to this package by changing the name of the package it imports.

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
