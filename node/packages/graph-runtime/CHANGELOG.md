# Changelog

All notable changes to this package will be documented in this file.

The format is based on Keep a Changelog and this project follows Semantic Versioning.

## [0.7.1] - 2027-01-01

No change of code. Published by the release workflow, so that the trusted publishers of the three packages are used.

## [0.7.0] - 2027-01-01

The first version of this package. It takes the version of `@cyanmycelium/graph-core` it was split from.

### Added

- The execution runtime of `@cyanmycelium/graph-core` 0.6.0 (`execution`, `materialize`), moved here without change of behaviour; the model is imported from `@cyanmycelium/graph-core` 0.7.0.
- From `@cyanmycelium/graph-node-authoring`: `RunnableNode`, `resolveSlotInputs`, `publishToFirstOutput`, `FuncSource`, `CalculationNode`, `IPlugin`, `IPluginContext` and `IOptimizer`, unchanged except for their imports.
- `calculationNodeType(methods, invoke)`: the class of a calculation catalogue, without the editor selector.
