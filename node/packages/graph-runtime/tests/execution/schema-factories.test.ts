import { GraphAtt, GraphClass, GraphLink, cloneable, type ILink } from "@cyanmycelium/graph-core";
import { Channel, LinkRegistry, NodeRegistry, RuntimeGraph, RuntimeNode, materializeSubGraphInto } from "../../src/index";

function load(json: string, nodes: NodeRegistry, links?: LinkRegistry) {
    const graph = new RuntimeGraph();
    const result = materializeSubGraphInto(graph, json, id => nodes.create(id) ?? null, id => links?.create(id) ?? null);
    expect(result.missingTypeIds).toEqual([]);
    expect(result.missingLinkTypeIds).toEqual([]);
    expect(result.skipped).toEqual([]);
    return graph;
}

describe("schema references restored by the runtime factories", () => {
    test("a v3 wall recovers its two attribute declarations and its saved temperatures", () => {
        class Wall extends RuntimeNode {
            @cloneable innerTemperature = 0;
            @cloneable outerTemperature = 0;
        }

        const wallClass = new GraphClass();
        const inner = new GraphAtt(wallClass);
        const outer = new GraphAtt(wallClass);
        const nodes = new NodeRegistry();
        const createWall = () => new Wall(null, null, true, wallClass);
        nodes.register("Wall", createWall, { label: "Wall", inputPorts: [], outputPorts: [] });

        const wall = createWall();
        wall.enabled = false;
        wall.innerTemperature = 21;
        wall.outerTemperature = 5;
        const json = JSON.stringify({
            version: 3,
            model: { nodes: [{ id: "w", typeId: "Wall", data: wall.serialize() }], connections: [] },
        });
        expect(JSON.parse(json).model.nodes[0].data).toEqual({
            enabled: false, asyncMode: "blocking", innerTemperature: 21, outerTemperature: 5,
        });

        const [loaded] = load(json, nodes).nodes;
        expect(loaded).not.toBe(wall);
        expect(loaded).toMatchObject({ enabled: false, innerTemperature: 21, outerTemperature: 5 });
        expect(loaded.class).toBe(wallClass);
        expect(loaded.class?.atts()[0]).toBe(inner);
        expect(loaded.class?.atts()[1]).toBe(outer);
    });

    test("v4 factories share Temperature and distinguish Inner and Outer with identical ports and data", () => {
        class Temperature extends RuntimeNode {
            @cloneable value = 0;
        }

        const wallClass = new GraphClass();
        const temperatureClass = new GraphClass();
        const value = new GraphAtt(temperatureClass);
        const inner = new GraphLink(wallClass, temperatureClass);
        const outer = new GraphLink(wallClass, temperatureClass);
        const nodes = new NodeRegistry();
        const links = new LinkRegistry();
        const createWall = () => new RuntimeNode(null, null, true, wallClass);
        const createTemperature = () => new Temperature(null, null, true, temperatureClass);
        const createChannel = (role: ILink) => new Channel<number>(undefined, undefined, "out", false, undefined, true, "value", role);
        nodes.register("Wall", createWall, { label: "Wall", inputPorts: [], outputPorts: [] });
        nodes.register("Temperature", createTemperature, { label: "Temperature", inputPorts: [], outputPorts: [] });
        links.register("Inner", () => createChannel(inner), { label: "Inner" });
        links.register("Outer", () => createChannel(outer), { label: "Outer" });

        const inside = createTemperature();
        const outside = createTemperature();
        inside.value = 21;
        outside.value = 5;
        const connection = (typeId: string, role: ILink, target: string) => {
            const channel = createChannel(role);
            channel.delayed = true;
            channel.initialValue = 12;
            return {
                id: `w:out->${target}:value`, typeId, data: channel.serialize(),
                from: { node: "w", port: "out" }, to: { node: target, port: "value" },
            };
        };
        const json = JSON.stringify({
            version: 4,
            model: {
                nodes: [
                    { id: "w", typeId: "Wall", data: createWall().serialize() },
                    { id: "a", typeId: "Temperature", data: inside.serialize() },
                    { id: "b", typeId: "Temperature", data: outside.serialize() },
                ],
                connections: [connection("Outer", outer, "b"), connection("Inner", inner, "a")],
            },
        });
        expect(json).not.toContain('"class"');
        const saved = JSON.parse(json).model.connections;
        expect(saved[0].data).toEqual(saved[1].data);

        const graph = load(json, nodes, links);
        const again = load(json, nodes, links);
        expect(again.nodes[1]).not.toBe(graph.nodes[1]);
        expect(again.links[0]).not.toBe(graph.links[0]);
        for (const restored of [graph, again, graph.clone()]) {
            const [wall, a, b] = restored.nodes;
            const [outsideLink, insideLink] = restored.links;
            expect(wall.class).toBe(wallClass);
            expect(a.class).toBe(temperatureClass);
            expect(b.class).toBe(temperatureClass);
            expect(a.class?.atts()[0]).toBe(value);
            expect(a).toHaveProperty("value", 21);
            expect(b).toHaveProperty("value", 5);
            expect(insideLink.class).toBe(inner);
            expect(outsideLink.class).toBe(outer);
            expect(insideLink.oini).toBe(wall);
            expect(insideLink.ofin).toBe(a);
            expect(outsideLink.ofin).toBe(b);
            expect(insideLink).toMatchObject({ slot: "out", toSlot: "value", delayed: true, initialValue: 12 });
        }
        expect(wallClass.nsc()).toHaveLength(2);
        expect(temperatureClass.psc()).toHaveLength(2);
        expect(temperatureClass.atts()).toHaveLength(1);
    });

    test("v3 connections without a type and factories without a schema remain unbound", () => {
        const nodes = new NodeRegistry();
        nodes.register("Plain", () => new RuntimeNode(), { label: "Plain", inputPorts: [], outputPorts: [] });
        const graph = load(JSON.stringify({
            version: 3,
            model: {
                nodes: [{ id: "a", typeId: "Plain" }, { id: "b", typeId: "Plain" }],
                connections: [{ from: { node: "a", port: "out" }, to: { node: "b", port: "in" } }],
            },
        }), nodes);
        expect(graph.nodes[0].class).toBeUndefined();
        expect(graph.links[0].class).toBeUndefined();
        expect(graph.links[0].ofin).toBe(graph.nodes[1]);
    });
});
