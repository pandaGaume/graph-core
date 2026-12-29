# @cyanmycelium/graph-core

A graph model and its execution runtime: nodes, links, channels, sessions, scheduling, and the materialization of a JSON topology into a live graph. Nothing else: no numerics, no geometry, no domain nodes.

## Installation

```bash
npm install @cyanmycelium/graph-core
```

The package ships ES modules and CommonJS, and requires Node.js 20.11 or later when used directly in Node.js. Both formats expose the same two entry points; a process should load one format only, since each format has its own copy of the classes. It uses TypeScript legacy decorators (`@cloneable`): a project that declares its own `@cloneable` fields needs `experimentalDecorators` in its `tsconfig.json`.

## Migration to 0.5.0

When moving from 0.4.x, check constructor calls in factories and `super(...)` calls in subclasses first. A JavaScript caller passing a position to `GraphNode` would silently store it as the schema definition.

| 0.4.x | 0.5.0 |
|---|---|
| `new GraphNode(a, b)` | Unchanged for a logical node. The optional third argument now takes an `IClass`. |
| `new GraphNode(a, b, position)` | `new SpatialGraphNode(a, b, position)` |
| `new RuntimeNode(a, b, undefined, false)` | `new RuntimeNode(a, b, false)` |
| `new RuntimeGraph(nodes, links, mode, inputs, outputs, hiddens, undefined, false)` | `new RuntimeGraph(nodes, links, mode, inputs, outputs, hiddens, false)` |

1. **Move pose access to spatial nodes.** Use `ISpatialNode` where code reads a pose. `INode` no longer extends `IHasPose`. `Graph` stays spatial. Remove `withNodePosition()` from runtime graph builders or `build()` will throw. `new GraphNodeBuilder().withPosition(p).build()` returns an `INode` backed by a `SpatialGraphNode`. Use `hasPosition` to check for a populated position.
2. **Update transform caches.** Remove `IFrameVersions`, `hasFrameVersions`, `poseVersion`, `frameVersion`, `touchPose()` and overrides of `onFrameChanged()`. In the geometry layer, check pose components and the parent chain so in-place edits and reparenting invalidate derived transforms.
3. **Check links before nodes.** An `IOlink` now passes both `isOlink` and `isNode`. Either end may be `null`. Custom links can extend `GraphOLink` to inherit `onsc()`, `opsc()`, `add()` and `remove()`. Use the accessors in subclasses because `_onsc` and `_opsc` can be undefined. For data flow, use the channels in `RuntimeGraph.links`. Adjacency also includes descriptive relations.
4. **Keep the document format.** Load a saved pose into a spatial instance to preserve `position`, `orientation` and `scale`. If you use schema definitions, [reuse them in factories](#restoring-definitions-from-a-document). Clones share `class` and documents omit it. Run [schema and instance checks](#inheritance-and-validation) explicitly after declaration and wiring.

## What is in the package

| module | what it holds |
|---|---|
| `graph` | the model: `GraphItem`, `GraphNode`, `SpatialGraphNode`, `GraphOLink`, `Graph`, the `Child` and `ApplyTo` structural relations, builders, the `@cloneable` contract behind `clone()` / `serialize()` / `deserialize()` |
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

## Logical and spatial nodes

`GraphNode` stores connectivity and derives its parent from the incoming `Child` link. `GraphOLink` is a node too, so another link may connect to it. `ILink` describes a link in the schema. `IOlink` describes an instance with nullable endpoints `oini` and `ofin`.

A self-loop occurs once in each of `onsc()` and `opsc()`. Moving one end leaves the other end in place. `GraphBuilder.replaceLink()` redirects references from the builder's own links to the replacement. Relations outside the builder keep their endpoints.

`GraphOLink.dispose()` clears both endpoints and detaches the ends of other links that point to it. Those links stay alive with their other ends intact. Calling `dispose()` again is safe.

`Graph.clone()` and `RuntimeGraph.clone()` copy each object in `nodes` and `links` once, then reconnect their links by object identity. This preserves cycles and links used as endpoints. Open ends and references outside the copied graph become `null`. The clones map the current `inputs`, `outputs` and `hiddens` to the copied nodes, preserving order, overlaps and empty lists.

Use `new SpatialGraphNode(onsc, opsc, position)` for a local pose. Calling `withPosition(p)` on a `GraphNodeBuilder` selects this class. The concrete `Graph` retains its optional position.

```ts
import { GraphNode, SpatialGraphNode } from "@cyanmycelium/graph-core/graph";

const group = new GraphNode();
const tip = new SpatialGraphNode(null, null, { x: 1, y: 0, z: 0 });
tip.parent = group;
```

`RuntimeNode` extends `GraphNode` directly. The optional `enabled` argument defaults to `true`. It follows `opsc` in `RuntimeNode(onsc, opsc, enabled, definition?)` and `hiddens` in `RuntimeGraph(nodes, links, mode, inputs, outputs, hiddens, enabled)`. The default `RuntimeGraphBuilder` rejects a position during construction.

`RuntimeGraph` infers missing input and output lists from the channels in its own `links`. An input has no incoming channel and an output has no outgoing channel. Open channels count at their connected end. Descriptive relations and channels owned by another graph leave these lists unchanged. When `hiddens` is omitted, it contains the nodes in neither of the resulting lists.

`ISpatialNode<B>` extends `INode<B>` and `IHasPose`. Each field is optional. `SpatialGraphNode` clones and serializes `position`, `orientation` and `scale` under their public names. Reassignment notifies observers.

Geometry consumers compute and cache transforms from the current pose and the `Child` hierarchy. Reading the component values also accounts for in-place edits, which bypass assignment notifications.

## Schema declarations

`GraphClass` extends `GraphNode`. Both `GraphAtt` and `GraphLink` extend `GraphClass`, so a link can declare attributes and either kind of declaration can be a link endpoint.

`GraphNode(onsc, opsc, definition?)` and `GraphOLink(oini, ofin, definition?)` expose the supplied definition as the read-only `class` field. It holds an `IClass` on a node and an `ILink` on an instance link. Omitting the definition leaves `class` undefined.

```ts
import { GraphAtt, GraphClass, GraphLink, GraphNode, GraphOLink } from "@cyanmycelium/graph-core/graph";

// Two numeric fields on a wall.
const wallWithFields = new GraphClass();
new GraphAtt(wallWithFields).metadata = { name: "innerTemperature" };
new GraphAtt(wallWithFields).metadata = { name: "outerTemperature" };

// A different model where each temperature has its own identity.
const wallClass = new GraphClass();
const temperatureClass = new GraphClass();
new GraphAtt(temperatureClass).metadata = { name: "value" };
const inner = new GraphLink(wallClass, temperatureClass);
const outer = new GraphLink(wallClass, temperatureClass);
inner.metadata = { name: "Inner" };
outer.metadata = { name: "Outer" };

const wall = new GraphNode(null, null, wallClass);
const inside = new GraphNode(null, null, temperatureClass);
const outside = new GraphNode(null, null, temperatureClass);
const innerLink = new GraphOLink(wall, inside, inner);
const outerLink = new GraphOLink(wall, outside, outer);
```

Both roles point to one temperature definition, so `innerLink.class?.fin === outerLink.class?.fin`. Cloning an instance or its graph keeps the same definition object, so `innerLink.clone().class === inner`. The reference stays in memory and is excluded from `serialize()`.

Changing `owner`, `ini` or `fin` updates the corresponding live lists returned by `atts()`, `nsc()` and `psc()`. Filtered calls return separate arrays. Instance links continue to use `onsc()` and `opsc()`.

Cloning a single declaration copies its metadata and keeps its owner or endpoint references. The copy starts detached from those lists. Assigning a reference registers that end. Disposing a declaration removes its own registrations. The existing `serialize()` method excludes these structural references.

### Inheritance and validation

`extends` holds direct references to base classes. `atts()`, `nsc()` and `psc()` stay local. `isA(actual, expected)` accepts identity and transitive inheritance. A clone has its own list of bases and shares the original definitions. Constraints stay on the definitions and do not change saved documents.

The following example uses the declarations above.

```ts
import { checkInstance, checkSchema, isA } from "@cyanmycelium/graph-core/graph";

const insulated = new GraphClass();
insulated.extends = [wallClass];
const thickness = new GraphAtt(wallClass);
thickness.metadata = { name: "thickness" };
thickness.required = true;
inner.minOut = 1;
inner.maxOut = 1;
inner.maxIn = 1;

checkSchema(insulated); // []
isA(insulated, wallClass); // true
const panel = Object.assign(new GraphNode(null, null, insulated), { thickness: 0.2 });
checkInstance(panel); // Inner.minOut is 1, found 0
new GraphOLink(panel, new GraphNode(null, null, temperatureClass), inner);
checkInstance(panel); // []
```

The example uses `Object.assign` to supply a value for validation. To preserve `thickness` when cloning or saving a panel, declare it as a `@cloneable` field on the instance class. Setting `required` alone does not persist the value.

Both checks return a list of problems. Run them explicitly after defining the schema and after wiring instances. Construction, loading and execution do not invoke them.

- `checkSchema(definition)` checks the definition, its bases and their declarations for inheritance cycles, unnamed required attributes and invalid bounds. Each bound must be a nonnegative integer. Each minimum defaults to zero and each maximum is unbounded when omitted.
- `att.qualifiedName` reads the declaring owner's `metadata.name` and the attribute's `metadata.name` as `owner:name`. It returns `undefined` if either name is missing or blank. Renaming or moving the attribute updates this read-only value without changing its ID or storing an extra field in documents.
- A class or link can inherit two attributes named `index` if their qualified names are distinct, for example `factor:index` and `audit:index`. For homonyms, `checkSchema` reports a missing or repeated qualified name. One declaration inherited through multiple paths counts once and keeps its original owner.
- A link can extend another link through `extends`. For every link base, `checkSchema` requires the source to match or specialize the base source and the target to match or specialize the base target. This also applies when an endpoint is itself a link.
- At graph compilation, `checkInstance(node, attributeKeys)` reads required fields using the generator's `ReadonlyMap<IAtt, string>`. Use the same map for the entire schema, including base types. This validates homonyms such as `factor:index` and `audit:index` independently. Without a mapping the key defaults to `metadata.name`. A field or getter must provide a value other than `null` or `undefined`. An inherited method does not satisfy this rule. A common ancestor contributes its rules once.
- Each typed link must connect instances of its declared source and target classes or their specializations. Checking a link validates both ends. Checking a node also validates its incident links. Untyped links carry no schema constraints.
- Check both endpoint instances for their respective counts. `minOut` and `maxOut` apply per source, `minIn` and `maxIn` per target. Each complete, compatible link counts once for its declaration and once for each distinct link ancestor in each applicable direction. This includes semantic relations outside the runtime channel list.
- For example, if `Inner` and `Outer` both extend `Measurement`, one of each consumes two slots under `Measurement.maxOut`. Only `Inner` and its own specializations satisfy `Inner.minOut`. Sharing the same endpoint classes alone creates no inheritance.

### Restoring definitions from a document

Create each definition once and capture it in the factory registered for the saved `typeId`. `RuntimeNode` accepts its `IClass` after `enabled`. `Channel` accepts its `ILink` after `toSlot`. For the example above, a factory can return `new RuntimeNode(null, null, true, wallClass)` or `new Channel(undefined, undefined, "out", false, undefined, true, "value", inner)`.

`materializeSubGraphInto` calls the factory before restoring the saved values with `deserialize()`. Two loads using the same definitions create independent instances that share those definitions. Give Inner and Outer distinct link type IDs in v4 when both roles use the same ports. A v3 connection without a link type keeps its generic channel with `class` undefined.

The loader asks the supplied link factory first. It also recognizes Studio's built-in IDs `Core.Execution:channel`, `Core.Graph:relation` and `Core.Graph:apply-to`. Relations stay accessible through `onsc()` and `opsc()`, including on a scene that does not execute. Only channels between runtime nodes enter the internal data flow. An unresolved explicit link type is skipped and reported in `missingLinkTypeIds` and `skipped`.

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
| `INode extends IHasTransform` with cached matrices | `ISpatialNode` carries the pose. Geometry consumers manage their own transform caches. |
| `position` typed `ICartesian` (2D, 3D or 4D), from Core's own geometry module | `position` typed `ICartesian3`, from `@spacexr/geometry` |
| `ISession.sceneStateView` (gravity, atmosphere, scene frame) | removed: a simulation layer declares it on the open `ISession` (see above) |
| `IUnitExpectation` imported from the units module | declared here, as the plain record it is; no unit conversion |
| relative imports without extension | explicit `.js` extensions (ESM) |
| `NodeRegistry`, `LinkRegistry` and node signatures in the `graph` module | in the `execution` module: they are written against runtime types |
| optional interface members typed `T` | also accept `undefined` explicitly, so a project compiled with `exactOptionalPropertyTypes` can assign the classes to their interfaces |

Since version 1.1, SpikyPanda Core re-exports the model and the runtime and keeps its transform tree as functions over pose data.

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
