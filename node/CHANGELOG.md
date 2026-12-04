# Changelog

All notable changes to this package will be documented in this file.

The format is based on Keep a Changelog and this project follows Semantic Versioning.

## [Unreleased]

## [0.1.0] - 2026-12-04

### Added

- Graph model: `GraphItem`, `GraphNode`, `GraphOLink`, `Graph`, the `Child` and `ApplyTo` structural relations, builders, the `@cloneable` contract, `Observable`.
- Execution runtime: `RuntimeNode`, `Channel`, `RuntimeGraph`, `Session`, `Scheduler` (static, dynamic, async), control ports, `StartNode`, `StopNode`, `RuntimeGraphBuilder`, `NodeRegistry`, `LinkRegistry`, node signatures.
- `materializeSubGraphInto`: registries plus a JSON definition give a wired graph.
- One optional `ICartesian3` position on a node, typed by `@spacexr/geometry`.
- Two entry points: `@cyanmycelium/graph-core` and `@cyanmycelium/graph-core/graph`, the model alone.
