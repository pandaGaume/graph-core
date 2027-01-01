import { Graph, GraphBuilder, GraphNode, GraphNodeBuilder, GraphOLink, SpatialGraphNode, isGraph, isNode, isOlink } from "@cyanmycelium/graph-core";
import { RuntimeGraph, RuntimeGraphBuilder, RuntimeNode } from "../../src/index";

describe("logical and spatial nodes", () => {
    test("empty adjacency lists start undefined and are allocated independently", () => {
        for (const node of [new GraphNode(), new RuntimeNode(), new GraphOLink(), new SpatialGraphNode()]) {
            expect(node.parent).toBeUndefined();
            expect(node.children).toEqual([]);
            expect(Reflect.get(node, "_onsc")).toBeUndefined();
            expect(Reflect.get(node, "_opsc")).toBeUndefined();
            const incoming = node.opsc();
            expect(incoming).toEqual([]);
            expect(node.opsc()).toBe(incoming);
            expect(Reflect.get(node, "_onsc")).toBeUndefined();
            const link = new GraphOLink(node, new GraphNode());
            expect(node.onsc()).toEqual([link]);
            expect(incoming).toEqual([]);
        }
    });

    test("enabled follows the graph arguments directly on logical runtime classes", () => {
        expect(Object.getPrototypeOf(RuntimeNode.prototype)).toBe(GraphNode.prototype);
        expect(new RuntimeNode().enabled).toBe(true);
        expect(new RuntimeGraph().enabled).toBe(true);
        const node = new RuntimeNode(null, null, false);
        const graph = new RuntimeGraph([], [], "static", null, null, null, false);
        for (const item of [node, graph]) {
            expect(item.enabled).toBe(false);
            expect(item.clone().enabled).toBe(false);
            expect(item).not.toBeInstanceOf(SpatialGraphNode);
            expect(item).not.toHaveProperty("position");
            expect(item.serialize()).not.toHaveProperty("position");
        }
        expect(new RuntimeGraphBuilder().withEnabled(false).build().enabled).toBe(false);
    });

    test("builders preserve an explicit position without requiring it for every node", () => {
        const position = { x: 1, y: 2, z: 3 };
        const builder = new GraphNodeBuilder().withPosition(position);
        expect(builder.build()).toBeInstanceOf(SpatialGraphNode);
        expect(builder.reset().build()).not.toHaveProperty("position");
        const graph = new Graph([], [], [], [], [], null, null, position);
        expect(new GraphBuilder(graph).build()).toHaveProperty("position", position);
        expect(() => new RuntimeGraphBuilder().withNodePosition(position).build()).toThrow(/position/i);
    });
});

describe("instance links participate in topology without inheriting a pose", () => {
    test("a link between two links has independent incoming and outgoing lists", () => {
        const a = new GraphOLink();
        const b = new GraphOLink();
        const outgoing = a.onsc();
        const relation = new GraphOLink(a, b);
        expect(isNode(relation)).toBe(true);
        expect(isOlink(relation)).toBe(true);
        expect(relation).not.toHaveProperty("position");
        expect(outgoing).toEqual([relation]);
        expect(b.opsc()).toEqual([relation]);
        expect(a.opsc()).toEqual([]);
        expect(b.onsc()).toEqual([]);
        relation.dispose();
        expect(outgoing).toEqual([]);
        expect(b.opsc()).toEqual([]);
    });

    test("explicit and open links take precedence over a chain of nodes", () => {
        const a = new RuntimeNode();
        const b = new RuntimeNode();
        const edge = new GraphOLink(a, b);
        const open = new GraphOLink(a);
        expect(isOlink(new GraphNode())).toBe(false);
        expect(isOlink({ oini: a, ofin: b })).toBe(false);
        expect(isOlink(new GraphOLink())).toBe(true);
        const graph = new GraphBuilder().withNodes(a, b).withLinks(edge).withLinks(open).build();
        expect(graph.links).toEqual([edge, open]);
        expect(isGraph(graph)).toBe(true);
        const chain = new RuntimeGraphBuilder().withNodes(a, b).withLinks(a, b).build();
        expect(chain.links).toHaveLength(1);
        expect(chain.links[0].oini).toBe(a);
        expect(chain.links[0].ofin).toBe(b);
    });
});
