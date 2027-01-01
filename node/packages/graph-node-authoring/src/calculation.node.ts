import { calculationNodeType, type Calculate, type CalculationNode, type ICalculationMethod } from "@cyanmycelium/graph-runtime";

import { editable } from "./graph.editor.js";

/**
 * The node class of one catalogue, as the studio edits it: the class of `calculationNodeType` of
 * `@cyanmycelium/graph-runtime`, whose `functionName` is offered as a choice among the names of the catalogue.
 */
export function createCalculationNodeType(methods: readonly ICalculationMethod[], invoke: Calculate): new (functionName?: string) => CalculationNode {
    const NodeType = calculationNodeType(methods, invoke);
    editable("string", { enum: methods.map((method) => method.name), title: "Function" })(NodeType.prototype, "functionName");
    return NodeType;
}
