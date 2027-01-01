# Provenance of graph-node-authoring

Legacy repository: `pandaGaume/spikypanda`, commit `d1acf61`. Paths on the left are relative to
`packages/dev/core/src` unless written in full.

| Legacy path | Here | Changes |
|---|---|---|
| `graph/graph.editor.ts` | `src/` | import of `IUnitTag` from `@spacexr/quantia` |
| `graph/graph.ontology.ts` | `src/` | none |
| `graph/graph.optimizer.ts` | `graph-runtime/src/execution/execution.optimizer.ts` | relative imports |
| `execution/execution.io.ts` | `graph-runtime/src/execution/` | relative imports |
| `execution/runnable.node.ts` | `graph-runtime/src/execution/` | relative imports |
| `execution/execution.source.func.ts` | `graph-runtime/src/execution/` | relative imports |
| `packages/dev/nodeeditor/src/plugin.interfaces.ts`, `IPlugin` and `IPluginContext` | `graph-runtime/src/execution/execution.plugin.ts` | `editors` has no type here: the studio declares it |
| `packages/tests/graph/editor-schema.test.ts` | `tests/` | import |
| `packages/tests/graph/serialize-cloneable.test.ts`, block "ONTOLOGY registry" | `tests/ontology.test.ts` | import |

On 1 January 2027 the package moved from the graph-engine repository to the graph-core repository, and the
execution helpers above moved to `@cyanmycelium/graph-runtime`; `calculation.node.ts` was split, the calculation node
to the runtime (`calculationNodeType`) and its editor selector here (`createCalculationNodeType`).

The legacy has no direct test of `execution.io.ts` and `runnable.node.ts`; none is added by this copy.
The metadata keys keep their legacy names (`spikypanda.editor`), so a class declared with either copy
is read by the other.
