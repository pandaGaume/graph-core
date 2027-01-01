import { Graph, GraphNode, GraphOLink } from "@cyanmycelium/graph-core";
import { Channel, RuntimeGraph, RuntimeNode } from "../../src/index";

describe("cloning links used as endpoints", () => {
    test("Graph resolves forward references between links and preserves open ends", () => {
        const node = new GraphNode();
        const left = new GraphOLink(node);
        const right = new GraphOLink(undefined, node);
        const relation = new GraphOLink(left, right);
        const graph = new Graph([node], [relation, left, right]);
        const copy: typeof graph = graph.clone();
        const [edge, from, to] = copy.links;

        expect(copy.nodes[0]).not.toBe(node);
        expect(edge).not.toBe(relation);
        expect(from).not.toBe(left);
        expect(to).not.toBe(right);
        expect(edge.oini).toBe(from);
        expect(edge.ofin).toBe(to);
        expect(from.oini).toBe(copy.nodes[0]);
        expect(from.ofin).toBeNull();
        expect(to.oini).toBeNull();
        expect(to.ofin).toBe(copy.nodes[0]);
        expect(from.onsc()[0]).toBe(edge);
        expect(to.opsc()[0]).toBe(edge);

        edge.dispose();
        expect(left.onsc()[0]).toBe(relation);
        expect(right.opsc()[0]).toBe(relation);
    });

    test("Graph makes one copy of a link shared by nodes and links", () => {
        const node = new GraphNode();
        const link = new GraphOLink(node);
        const relation = new GraphOLink(link, node);
        const graph = new Graph([node, link], [link, relation]);
        const copy: typeof graph = graph.clone();

        expect(copy.nodes[1]).not.toBe(link);
        expect(copy.links[0]).toBe(copy.nodes[1]);
        expect(copy.links[1].oini).toBe(copy.links[0]);
        expect(copy.links[0].oini).toBe(copy.nodes[0]);
    });

    test("RuntimeGraph reconnects a cycle of channels without touching the original", () => {
        const node = new RuntimeNode();
        const a = new Channel(node, undefined, "a");
        const b = new Channel(a, undefined, "b");
        a.ofin = b;
        const graph = new RuntimeGraph([node], [a, b]);
        const copy = graph.clone();
        const [first, second] = copy.links;

        expect(first).not.toBe(a);
        expect(second).not.toBe(b);
        expect(first.oini).toBe(copy.nodes[0]);
        expect(first.ofin).toBe(second);
        expect(second.oini).toBe(first);
        expect(second.ofin).toBeNull();
        expect(first.onsc()[0]).toBe(second);
        expect(second.opsc()[0]).toBe(first);
        expect(a.ofin).toBe(b);
        expect(b.oini).toBe(a);
        expect(node.onsc()).toHaveLength(1);
        expect(node.onsc()[0]).toBe(a);
    });

    test("a nested graph reconnects its own links and leaves external endpoints open", () => {
        const external = new GraphNode();
        const node = new GraphNode();
        const port = new GraphOLink(external, node);
        const loop = new GraphOLink(port, port);
        const inner = new Graph([node], [loop, port]);
        const outer = new Graph([inner], [new GraphOLink(inner)]);
        const copy = outer.clone();
        const [innerLoop, innerPort] = copy.nodes[0].links;

        expect(copy.links[0].oini).toBe(copy.nodes[0]);
        expect(innerLoop.oini).toBe(innerPort);
        expect(innerLoop.ofin).toBe(innerPort);
        expect(innerPort.oini).toBeNull();
        expect(innerPort.ofin).toBe(copy.nodes[0].nodes[0]);
        expect(external.onsc()).toEqual([port]);
    });
});
