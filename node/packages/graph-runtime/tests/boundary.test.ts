/**
 * The runtime builds on the model and does not carry a copy of it: every model
 * name comes from `@cyanmycelium/graph-core`, and the runtime entry exposes the
 * runtime only.
 */
import * as model from "@cyanmycelium/graph-core";

import * as runtime from "../src/index";

describe("runtime boundary", () => {
    test("the runtime entry exposes the runtime", () => {
        const names = Object.keys(runtime);
        for (const name of ["RuntimeNode", "RuntimeGraph", "Channel", "Session", "Scheduler", "NodeRegistry", "LinkRegistry", "materializeSubGraphInto", "RunnableNode", "CalculationNode", "calculationNodeType", "FuncSource", "publishToFirstOutput", "resolveSlotInputs"]) {
            expect(names).toContain(name);
        }
    });

    test("the runtime entry re-exports nothing of the model", () => {
        const names = new Set(Object.keys(runtime));
        expect(Object.keys(model).filter((name) => names.has(name))).toEqual([]);
    });
});
