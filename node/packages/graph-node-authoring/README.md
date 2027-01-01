# @cyanmycelium/graph-node-authoring

What a node of the CyanMycelium graph declares for the studio, whatever the node computes. Neural nodes and
simulation nodes both use it; it depends on neither. It builds on [`@cyanmycelium/graph-core`](../graph-core/README.md)
(the model) and [`@cyanmycelium/graph-runtime`](../graph-runtime/README.md) (the execution).

| Export | Use |
|---|---|
| `editable`, `viewable`, `editor`, `getEditorSchema` | declare the properties of a node, with unit, bounds and description; an editor or an MCP tool reads the declaration |
| `ONTOLOGY` | the registry of link types; it seeds only the structural `child` and `applyTo`, each plugin registers its own named relations |
| units of ports | the expectations of units of a port, named as `@spacexr/quantia` names them |
| `createCalculationNodeType` | the calculation node of `@cyanmycelium/graph-runtime`, with the **Function** selector of the editor |

`resolveSlotInputs`, `publishToFirstOutput`, `RunnableNode`, `FuncSource`, `IOptimizer`, `IPlugin` and
`IPluginContext` moved to `@cyanmycelium/graph-runtime` on 1 January 2027; import them from there.

This is not Node.js tooling. Copied from SpikyPanda, see [PROVENANCE.md](PROVENANCE.md).

## Calculation nodes

`createCalculationNodeType(methods, invoke)` creates a class for a catalogue of named functions: the class of
`calculationNodeType` of `@cyanmycelium/graph-runtime`, whose `functionName` the editor offers as the **Function** selector. Each method declares named inputs with a type
and an `optional` flag, plus one typed output. A provider can attach a schema to a port.
A calculation has no integration step or physical state of its own. Each firing consumes the
latest arguments, awaits `invoke(method, args)` once and publishes one value. A composite value
uses one object port. Missing required inputs and unexpected names fail before dispatch.
Use `session.runAsync(t)` for these nodes. Changing the selection discards stale replies and
notifies Studio to reconcile the ports.

```ts
import { createCalculationNodeType } from "@cyanmycelium/graph-node-authoring";

const Node = createCalculationNodeType([{
    name: "square",
    inputs: [{ slot: "x", type: "float", optional: false }],
    output: { slot: "result", type: "float", optional: false },
}], async (_method, args) => Number(args.x) ** 2);

const square = new Node("square");
await square.calculate({ x: 3 }); // 9
```
