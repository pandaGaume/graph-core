import { defineConfig } from "tsup";

const shared = {
    entry: { index: "src/index.ts" },
    target: "es2022" as const,
    dts: true,
    sourcemap: true,
    treeshake: true,
    // The model stays external: a consumer of the model and of the runtime gets one GraphNode.
    external: ["@cyanmycelium/graph-core"] as string[],
};

export default defineConfig([
    { ...shared, format: ["esm"], clean: false },
    { ...shared, format: ["cjs"], clean: false },
]);
