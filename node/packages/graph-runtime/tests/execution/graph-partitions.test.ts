import { ApplyTo, Graph, GraphOLink } from "@cyanmycelium/graph-core";
import { Channel, RuntimeGraph, RuntimeGraphBuilder, RuntimeNode, Session, type ISession } from "../../src/index";

describe("runtime graph partitions", () => {
    test("a descriptive relation before a channel leaves positional ports and delivery intact", () => {
        class Source extends RuntimeNode {
            public override fire(session: ISession): void { this.publishAll(session, "out", 42); }
        }
        class Sink extends RuntimeNode {
            public received?: unknown;
            public override fire(session: ISession): void { this.received = this.consumeLatest(session, "in"); }
        }
        const a = new Source();
        const b = new Sink();
        const relation = new GraphOLink(b, a);
        const graph = new RuntimeGraphBuilder().withNodes(a, b).withChannel(a, b, "out", "in").build();
        const session = new Session(graph);

        for (const current of [graph, graph.clone()]) {
            expect(current.inputs).toHaveLength(1);
            expect(current.inputs[0]).toBe(current.nodes[0]);
            expect(current.outputs).toHaveLength(1);
            expect(current.outputs[0]).toBe(current.nodes[1]);
            expect(current.hiddens).toHaveLength(0);
            expect(current.inputPorts.map(port => port.slot)).toEqual([0]);
            expect(current.outputPorts.map(port => port.slot)).toEqual([0]);
        }
        expect(session.requiredInputsOf(a)).toBe(0);
        expect(session.requiredInputsOf(b)).toBe(1);
        session.run(0);
        expect(b.received).toBe(42);
        session.reconcileTopology(graph.nodes, graph.links);
        expect(graph.inputs[0]).toBe(a);
        expect(graph.outputs[0]).toBe(b);
        expect(b.onsc()[0]).toBe(relation);
    });

    test("a channel in a different graph does not change the partitions of shared nodes", () => {
        const a = new RuntimeNode();
        const b = new RuntimeNode();
        const other = new RuntimeGraph([a, b], [new Channel(a, b)]);
        const isolated = new RuntimeGraph([b, a], []);
        expect(other.inputs).toEqual([a]);
        expect(other.outputs).toEqual([b]);
        expect(isolated.inputs).toEqual([b, a]);
        expect(isolated.outputs).toEqual([b, a]);
        expect(isolated.hiddens).toEqual([]);
    });

    test("a fault connected only by ApplyTo remains both an input and an output", () => {
        const fault = new RuntimeNode();
        const motor = new RuntimeNode();
        const sensor = new RuntimeNode();
        const relation = new ApplyTo(fault, motor);
        const graph = new RuntimeGraph([fault, motor, sensor], [new Channel(motor, sensor)]);
        expect(graph.inputs).toEqual([fault, motor]);
        expect(graph.outputs).toEqual([fault, sensor]);
        expect(graph.hiddens).toEqual([]);
        expect(motor.opsc()[0]).toBe(relation);
    });

    test("open, delayed and disabled channels count at their connected ends", () => {
        const a = new RuntimeNode();
        const b = new RuntimeNode();
        const graph = new RuntimeGraphBuilder().withNodes(a, b)
            .withInputPort(a, "feed")
            .withLinks(new Channel(a, b, "step", true, 1, false))
            .withOutputPort(b, "result").build();
        expect(graph.inputs).toEqual([]);
        expect(graph.outputs).toEqual([]);
        expect(graph.hiddens).toEqual([a, b]);
        expect(graph.inputPorts[0].slot).toBe("feed");
        expect(graph.outputPorts[0].slot).toBe("result");
    });

    test("an explicit empty input list participates in the default hidden partition", () => {
        const a = new RuntimeNode();
        const b = new RuntimeNode();
        const graph = new RuntimeGraph([a, b], [new Channel(a, b)], "dynamic", []);
        const copy = graph.clone();
        for (const current of [graph, copy]) {
            expect(current.inputs).toEqual([]);
            expect(current.outputs).toEqual([current.nodes[1]]);
            expect(current.hiddens).toEqual([current.nodes[0]]);
        }
        expect(copy.inputs).not.toBe(graph.inputs);
    });

    test("a clone keeps the selected nodes when named boundary channels were added later", () => {
        const a = new RuntimeNode();
        const b = new RuntimeNode();
        const graph = new RuntimeGraph([a, b], [new Channel(a, b)]);
        graph.links.push(new Channel(undefined, a, "feed"), new Channel(b, undefined, "result"));
        graph.invalidateTopology();
        const copy = graph.clone();
        expect(copy.inputs[0]).toBe(copy.nodes[0]);
        expect(copy.outputs[0]).toBe(copy.nodes[1]);
        expect(copy.hiddens).toEqual([]);
        expect(copy.inputPorts[0].slot).toBe("feed");
        expect(copy.outputPorts[0].slot).toBe("result");
    });
});

test("Graph and RuntimeGraph clones preserve partition order, overlap and node identity", () => {
    const [a, b, c, d] = Array.from({ length: 4 }, () => new RuntimeNode());
    const nodes = [a, b, c, d];
    const graphs = [
        new Graph(nodes, [], [c, a], [a, b], [d]),
        new RuntimeGraphBuilder().withNodes(...nodes).withInputs(c, a).withOutputs(a, b).withHiddens(d).build(),
    ];
    for (const graph of graphs) {
        const copy = graph.clone();
        expect(copy.inputs).not.toBe(graph.inputs);
        expect(copy.outputs).not.toBe(graph.outputs);
        expect(copy.hiddens).not.toBe(graph.hiddens);
        expect(copy.inputs).toHaveLength(2);
        expect(copy.outputs).toHaveLength(2);
        expect(copy.hiddens).toHaveLength(1);
        expect(copy.inputs[0]).toBe(copy.nodes[2]);
        expect(copy.inputs[1]).toBe(copy.nodes[0]);
        expect(copy.outputs[0]).toBe(copy.inputs[1]);
        expect(copy.outputs[1]).toBe(copy.nodes[1]);
        expect(copy.hiddens[0]).toBe(copy.nodes[3]);
        expect(copy.inputs[0]).not.toBe(c);
    }
});
