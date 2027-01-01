import { Channel, RuntimeGraphBuilder, RuntimeNode, Session, type ISession } from "@cyanmycelium/graph-runtime";
import { type ICalculationMethod } from "@cyanmycelium/graph-runtime";
import { createCalculationNodeType, getEditorSchema } from "../src/index.js";

const methods: ICalculationMethod[] = [
    {
        name: "scale",
        inputs: [{ slot: "value", type: "float", optional: false }, { slot: "factor", type: "float", optional: true }],
        output: { slot: "result", type: "float", optional: false },
    },
    { name: "pair", inputs: [], output: { slot: "result", type: "object", optional: false } },
];

test("selector, ports, invalid selection, clone and saved selection follow the same signature", () => {
    const Node = createCalculationNodeType(methods, async () => 1);
    const node = new Node();
    const changes: string[] = [];
    node.onPropertyChanged.add((event) => changes.push(String(event.propertyName)));
    expect(getEditorSchema(node).fields.find((field) => field.propertyName === "functionName")?.options?.enum).toEqual(["scale", "pair"]);
    expect(node.inputPorts).toEqual(methods[0].inputs);
    node.functionName = "pair";
    expect(changes).toContain("ports");
    expect(() => { node.functionName = "missing"; }).toThrow("Unknown");
    expect(node.inputPorts).toHaveLength(0);
    expect(node.outputPorts).toEqual([methods[1].output]);
    expect(node.clone().functionName).toBe("pair");
    const restored = new Node();
    restored.deserialize(node.serialize());
    expect(restored.functionName).toBe("pair");
    expect(restored.outputPorts[0].type).toBe("object");
    expect(() => restored.deserialize({ functionName: "unknown" })).toThrow("Unknown");
});

test("unknown and missing arguments do not reach the provider", async () => {
    const Node = createCalculationNodeType(methods, async (_, args) => Number(args.value) * Number(args.factor ?? 1));
    const node = new Node();
    await expect(node.calculate({})).rejects.toThrow("Missing argument value");
    await expect(node.calculate({ value: 1, typo: 3 })).rejects.toThrow("Unexpected argument typo");
    await expect(node.calculate({ value: 0 })).resolves.toBe(0);
    await expect(node.calculate({ value: 1, factor: 7 })).resolves.toBe(7);
});

test("the asynchronous graph passes named inputs to one typed output and omits the optional unwired port", async () => {
    const values: unknown[] = [];
    class Source extends RuntimeNode {
        public override fire(session: ISession): void { this.publishAll(session, "start", 5); }
    }
    class Sink extends RuntimeNode {
        public override fire(session: ISession): void { values.push(this.consumeLatest(session, "end")); }
    }
    const Node = createCalculationNodeType(methods, async (method, args) => {
        expect(method.name).toBe("scale");
        expect(args).toEqual({ value: 5 });
        return 2 * Number(args.value);
    });
    const first = new Source();
    const last = new Sink();
    const node = new Node();
    const graph = new RuntimeGraphBuilder().withMode("dynamic").withNodes(first, node, last)
        .withLinks(new Channel(first, node, "start", false, undefined, true, "value"), new Channel(node, last, "result", false, undefined, true, "end"))
        .build();
    const session = new Session(graph);
    await session.runAsync(0);
    expect(values).toEqual([10]);
});

test("a reply for a past signature never publishes on new ports", async () => {
    let finish!: (value: unknown) => void;
    const Node = createCalculationNodeType(methods, () => new Promise((resolve) => { finish = resolve; }));
    const node = new Node("pair");
    const end = new RuntimeNode();
    const graph = new RuntimeGraphBuilder().withMode("dynamic").withNodes(node, end)
        .withLinks(new Channel(node, end, "result")).build();
    const session = new Session(graph);
    const running = node.fireAsync(session, 0);
    node.functionName = "scale";
    finish({ value: 2 });
    await running;
    expect(session.linkStates[0].ready).toBe(false);
});
