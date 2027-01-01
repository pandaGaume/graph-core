import { defineConfig } from "tsup";

const shared = {
    entry: { index: "src/index.ts" },
    target: "es2022" as const,
    dts: true,
    sourcemap: true,
    splitting: true,
    treeshake: true,
    clean: false,
    external: ["@cyanmycelium/graph-core", "@cyanmycelium/graph-runtime"] as string[],
};

export default defineConfig([
    { ...shared, format: ["esm"] },
    { ...shared, format: ["cjs"] },
]);
