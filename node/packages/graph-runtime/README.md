# @cyanmycelium/graph-runtime

The execution runtime of the CyanMycelium graph, on the model of [`@cyanmycelium/graph-core`](../graph-core/README.md): runtime nodes, channels, runtime graphs, sessions, scheduling, registries, plugins, calculation nodes and the materialization of a JSON topology into a live graph. No numerics, no geometry, no domain nodes.

## Installation

```bash
npm install @cyanmycelium/graph-core @cyanmycelium/graph-runtime
```

ES modules and CommonJS, Node.js 20.11 or later. The model stays in `@cyanmycelium/graph-core` and is not bundled here: a `RuntimeNode` of this package is a `GraphNode` of the model package, and this entry re-exports nothing of the model (`tests/boundary.test.ts`).

## What is in the package

| module | what it holds |
|---|---|
| `execution` | `RuntimeNode`, `Channel`, `RuntimeGraph`, `Session`, `Scheduler` (static, dynamic, async), control ports, `StartNode`, `StopNode`, `RuntimeGraphBuilder`, `NodeRegistry` and `LinkRegistry`, node signatures, `IPortDescriptor` and `IUnitExpectation` |
| node helpers | `RunnableNode` (start and stop lifecycle), `resolveSlotInputs` and `publishToFirstOutput`, `FuncSource`, `CalculationNode` and `calculationNodeType`, `IOptimizer` |
| plugins | `IPlugin` and `IPluginContext`: where a plugin registers its node and link types |
| `materialize` | `materializeSubGraphInto`: registries plus a JSON definition give a wired graph |

The node helpers, the calculation node and the plugin contract came from `@cyanmycelium/graph-node-authoring` of the graph-engine repository on 1 January 2027, unchanged except for their imports. `calculationNodeType` is the former `createCalculationNodeType` without the studio selector: `@cyanmycelium/graph-node-authoring` keeps `createCalculationNodeType`, which adds it.

## Calculation nodes

`calculationNodeType(methods, invoke)` creates a class for a catalogue of named functions. Each method declares named inputs with a type and an `optional` flag, plus one typed output. Each firing consumes the latest arguments, awaits `invoke(method, args)` once and publishes one value. Use `session.runAsync(t)` for these nodes.

## Session state of a host

`ISession` is an interface, and it is open: a host that binds state to a session (a scene, a clock, a logger) declares the field by declaration merging, and writes it on the session object. The runtime never reads it, and every session qualifies, including the inner session this package creates for a nested graph.

```ts
declare module "@cyanmycelium/graph-runtime" {
    interface ISession { scene?: MyScene }
    interface Session { scene?: MyScene }
}
```

## Known defects, inherited

Three tests fail here exactly as they fail in SpikyPanda, on delayed and disabled channels. They are marked `test.fails`, so the suite goes red the day one of them is fixed:

- a disabled channel still gates its consumer in dynamic mode;
- re-seeding a delayed channel at reset overflows its buffer (capacity 1);
- a cycle broken by a delayed channel overflows the same way in static mode.

## Development

From `node/`, the workspace root:

```bash
npm install
npm run check     # typecheck, tests, build of the three packages
```

## License

Apache-2.0. See [LICENSE](LICENSE).
