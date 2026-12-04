import { defineConfig } from "tsup";

const shared = {
    entry: { index: "src/index.ts", graph: "src/model.ts" },
    target: "es2022",
    dts: true,
    sourcemap: true,
    // Both entries share one copy of every class, in both formats: a consumer
    // that loads the model entry and the full entry gets the same GraphNode.
    splitting: true,
    treeshake: true,
} as const;

export default defineConfig([
    { ...shared, format: ["esm"], clean: false },
    {
        ...shared,
        format: ["cjs"],
        clean: false,
        // @spacexr/geometry ships ES modules only. The CommonJS build inlines
        // the one function taken from it (a stateless guard), so that a
        // CommonJS consumer, jest for instance, needs no ESM interop.
        noExternal: ["@spacexr/geometry"],
    },
]);
