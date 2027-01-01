import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    resolve: {
        alias: { "@cyanmycelium/graph-core": fileURLToPath(new URL("../graph-core/src/index.ts", import.meta.url)) },
    },
    test: {
        environment: "node",
        globals: true,
        include: ["tests/**/*.test.ts"],
    },
});
