import { defineConfig } from "tsup";

export default defineConfig({
    entry: { index: "src/index.ts", graph: "src/model.ts" },
    format: ["esm"],
    target: "es2022",
    dts: true,
    sourcemap: true,
    clean: true,
    splitting: true,
    treeshake: true,
});
