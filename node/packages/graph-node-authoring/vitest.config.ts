import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const sibling = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
    resolve: {
        alias: {
            "@cyanmycelium/graph-core": sibling("../graph-core/src/index.ts"),
            "@cyanmycelium/graph-runtime": sibling("../graph-runtime/src/index.ts"),
        },
    },
    test: {
        environment: "node",
        globals: true,
        include: ["tests/**/*.test.ts"],
    },
});
