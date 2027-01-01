# Changelog

All notable changes to this package will be documented in this file.

The format is based on Keep a Changelog and this project follows Semantic Versioning.

## [0.7.1] - 2027-01-01

No change of code. Published by the release workflow, so that the trusted publishers of the three packages are used.

## [0.7.0] - 2027-01-01

See the [migration guide](README.md#migration-to-070).

### Changed

- The package holds the model only. The execution runtime (`execution`, `materialize`) is the new package `@cyanmycelium/graph-runtime`; import its names from there.
- `@cyanmycelium/graph-core/graph` is kept and gives the same as the main entry.

### Added

- `cloneTopology` is exported, for the runtime.

## [0.6.0] - 2026-12-31

### Added

- `GraphAtt.qualifiedName` computes `owner:name` from the declaration metadata. On classes and links, `checkSchema` accepts homonyms with distinct qualified names and counts a shared declaration once across inheritance paths.
- `checkInstance` accepts an optional declaration-to-key map for validating generated fields during graph compilation.
- Specialized links must keep or narrow both endpoints of every link base. A compatible instance counts once towards each ancestor's incoming and outgoing bounds at the respective endpoints.

## [0.5.0] - 2026-12-29

See the [migration guide](README.md#migration-to-050) before updating constructors and custom links.

### Added

- Both entry points export `GraphClass`, `GraphLink` and `GraphAtt` for navigating schema declarations with `atts()`, `nsc()` and `psc()`.
- Classes accept direct bases in `extends`, links accept `minOut`, `maxOut`, `minIn` and `maxIn`, and attributes accept `required`. All six fields are optional.
- Both entry points export `isA`, `checkSchema` and `checkInstance` for explicit inheritance, endpoint and constraint checks. Declaration lists remain local.
- `GraphNode` and `GraphOLink` accept an optional definition as their third constructor argument. Clones share the original `class` reference. Serialized values are unchanged.
- `RuntimeNode` and `Channel` accept an optional definition as their fourth and eighth argument respectively. Registered factories can now restore the shared definition before loading saved values.

### Changed

- `IOlink` extends `INode`. A link passes both type guards, even with an open end. Check `isOlink` first when dispatching by kind. Custom nodes now need `add` and `remove` to pass `isNode`.
- Use `SpatialGraphNode` for the optional local pose previously held by `GraphNode`. It preserves the serialized keys `position`, `orientation` and `scale`. `RuntimeNode` still extends `GraphNode` directly.
- The constructors of `RuntimeNode` and `RuntimeGraph` no longer take a position. Pass `enabled` as the third and seventh argument respectively.

### Fixed

- `RuntimeGraph` now infers its inputs and outputs from its own channels, so unrelated connections cannot hide positional ports.
- `Graph.clone()` and `RuntimeGraph.clone()` preserve the current input, output and hidden partitions in their original order.
- Subgraph loading keeps semantic links on their endpoints and skips unresolved explicit link types. Legacy untyped connections remain channels.
- Disposing a link opens the incident ends of neighboring links without disposing them. Replacing a link preserves references from outside the builder.

### Removed

- Removed `IFrameVersions`, `hasFrameVersions`, both version counters, `touchPose()` and `onFrameChanged()`. Geometry consumers now manage their transform caches from pose values and the parent chain.

## [0.4.0] - 2026-12-09

### Added

- `graph.metadata.ts` gathers everything about metadata: `IMetadata`, `IMcpGrammar`, `IHasMetadata` and `hasMetadata` move there from `graph.interfaces.ts` (same exports, no change for a consumer), next to new helpers:
  - `grammarFor(metadata, locale)`: the documented lookup (exact code, then language without the region, then `grammar`), never merged.
  - `checkMetadata(value)`: the problems of a value, one message each, `[]` when valid.
  - `updateMetadata(current, patch)` and `MetadataPatch`: partial change, a field given replaces it as a whole, `null` removes it.
  - `METADATA_FIELDS`, `MCP_GRAMMAR_FIELDS`, `METADATA_JSON_SCHEMA`, `MCP_GRAMMAR_JSON_SCHEMA`.

## [0.3.0] - 2026-12-09

### Added

- Metadata on every graph item: `IMetadata` (`name`, `displayName`, `description`, `grammar`, `grammars`, `extensions`), `IMcpGrammar` (`description`, `instructions`), `IHasMetadata`, and the guard `hasMetadata`. `IGraphItem` now extends `IHasMetadata`.
- `GraphItem.metadata`, a reactive property: reassigning it fires `onPropertyChanged("metadata")`.
- `grammar` holds the MCP grammar in the document's language; `grammars` holds optional translations by locale code, each replacing `grammar` as a whole for its locale.

### Changed

- `serialize()` writes `metadata` when set, as a deep copy; `deserialize()` replaces it as a whole when the key is present (fields are never merged), clears it on `null` or a non-object, and keeps it when the key is absent, so older documents load unchanged. `clone()` copies it deeply.

## [0.2.0] - 2026-12-04

### Added

- Pose as plain data: `orientation` (`IQuaternion`) and `scale` (`ICartesian3`) on a node, next to `position`, typed by `@spacexr/geometry`. `IHasPose`, and `INode` now extends it. Cloned and serialized under their own keys.
- The extension point for a geometry layer: `IFrameVersions` (`poseVersion`, `frameVersion`, `touchPose()`), implemented by `GraphNode`, the guard `hasFrameVersions`, and the protected hook `GraphNode.onFrameChanged()`. A change of pose or of parent reaches the frame version of every descendant.
- A CommonJS build next to the ES modules, with the same two entry points, for consumers that cannot load ES modules (jest in CommonJS mode).
- `typesVersions`, so that `@cyanmycelium/graph-core/graph` resolves under the TypeScript `node` module resolution.

### Changed

- `serialize()` of a node lists `orientation` and `scale` (undefined when unset, so absent from the JSON).
- `ISession` is documented as open to declaration merging for the per-session state of a host.

## [0.1.0] - 2026-12-04

### Added

- Graph model: `GraphItem`, `GraphNode`, `GraphOLink`, `Graph`, the `Child` and `ApplyTo` structural relations, builders, the `@cloneable` contract, `Observable`.
- Execution runtime: `RuntimeNode`, `Channel`, `RuntimeGraph`, `Session`, `Scheduler` (static, dynamic, async), control ports, `StartNode`, `StopNode`, `RuntimeGraphBuilder`, `NodeRegistry`, `LinkRegistry`, node signatures.
- `materializeSubGraphInto`: registries plus a JSON definition give a wired graph.
- One optional `ICartesian3` position on a node, typed by `@spacexr/geometry`.
- Two entry points: `@cyanmycelium/graph-core` and `@cyanmycelium/graph-core/graph`, the model alone.
