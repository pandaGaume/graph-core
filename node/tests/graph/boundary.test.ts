/**
 * The graph model (`src/model.ts`, `src/graph`, `src/events`, `src/types.ts`)
 * must stay usable without the execution runtime. This walks the imports of
 * the model entry and fails on the first one that leaves the model.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import * as model from "../../src/model";
import * as everything from "../../src/index";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const ALLOWED_PACKAGES = new Set(["reflect-metadata", "@spacexr/geometry", "@spacexr/geometry/cartesian3"]);

function closure(entry: string): { files: string[]; packages: string[] } {
    const files = new Set<string>();
    const packages = new Set<string>();
    const visit = (file: string): void => {
        if (files.has(file)) return;
        files.add(file);
        const text = readFileSync(file, "utf8");
        for (const match of text.matchAll(/(?:import|export)\s+(?:type\s+)?(?:[^"';]*?\s+from\s+)?["']([^"']+)["']/g)) {
            const spec = match[1]!;
            if (!spec.startsWith(".")) {
                packages.add(spec);
                continue;
            }
            const target = resolve(dirname(file), spec.replace(/\.js$/, ".ts"));
            if (!existsSync(target)) throw new Error(`unresolved import ${spec} in ${file}`);
            visit(target);
        }
    };
    visit(entry);
    return { files: [...files].map((f) => relative(SRC, f).split(sep).join("/")).sort(), packages: [...packages].sort() };
}

describe("model boundary", () => {
    const { files, packages } = closure(resolve(SRC, "model.ts"));

    test("the model reaches no file of the runtime", () => {
        expect(files.length).toBeGreaterThan(8);
        expect(files.filter((f) => !/^(model\.ts|types\.ts|graph\/|events\/)/.test(f))).toEqual([]);
    });

    test("the model depends on reflect-metadata and @spacexr/geometry only", () => {
        expect(packages.filter((p) => !ALLOWED_PACKAGES.has(p))).toEqual([]);
    });

    test("the model entry exposes the model and none of the runtime", () => {
        const names = Object.keys(model);
        for (const name of ["GraphItem", "GraphNode", "SpatialGraphNode", "GraphOLink", "GraphClass", "GraphLink", "GraphAtt", "Graph", "Child", "GraphBuilder", "GraphNodeBuilder", "Observable", "cloneable", "isCartesian3", "hasPosition"]) {
            expect(names).toContain(name);
        }
        for (const name of ["RuntimeNode", "RuntimeGraph", "Channel", "Session", "Scheduler", "NodeRegistry", "LinkRegistry", "materializeSubGraphInto"]) {
            expect(names).not.toContain(name);
            expect(Object.keys(everything)).toContain(name);
        }
    });

    test("the full entry re-exports the very same model objects", () => {
        for (const name of Object.keys(model) as Array<keyof typeof model>) {
            expect((everything as Record<string, unknown>)[name]).toBe(model[name]);
        }
    });
});
