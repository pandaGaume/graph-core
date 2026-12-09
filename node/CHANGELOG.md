# Changelog

All notable changes to this package will be documented in this file.

The format is based on Keep a Changelog and this project follows Semantic Versioning.

## [Unreleased]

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
