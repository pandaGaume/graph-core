# Changelog

All notable changes to this package will be documented in this file.

The format is based on Keep a Changelog and this project follows Semantic Versioning.

## [0.7.1] - 2027-01-01

No change of code. Published by the release workflow, so that the trusted publishers of the three packages are used.

## [0.7.0] - 2027-01-01

The first published version. It takes the version of `@cyanmycelium/graph-core` and `@cyanmycelium/graph-runtime`.

### Changed

- Moved from the graph-engine repository to the graph-core repository; licensed Apache-2.0 like the rest of that repository.
- `RunnableNode`, `resolveSlotInputs`, `publishToFirstOutput`, `FuncSource`, `IOptimizer`, `IPlugin` and `IPluginContext` moved to `@cyanmycelium/graph-runtime`.
- `createCalculationNodeType` is now the calculation node of `@cyanmycelium/graph-runtime` (`calculationNodeType`) with the **Function** selector of the editor added.
- `ONTOLOGY` seeds only the structural relations `child` and `applyTo`; each plugin registers its named relations (`scene`, `solver`, `atmosphere`, `shared`...).

### Removed

- The dependency on `@spacexr/quantia`, which no file imported.
