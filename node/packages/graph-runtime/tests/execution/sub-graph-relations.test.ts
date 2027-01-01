import { ApplyTo, GraphClass, GraphLink, GraphNode, GraphOLink, cloneable, isApplyToRelation } from "@cyanmycelium/graph-core";
import { Channel, LinkRegistry, RuntimeGraph, RuntimeNode, Session, materializeSubGraphInto } from "../../src/index";

const from = { node: "a", port: "out" };
const to = { node: "b", port: "in" };

function documentWith(connections: object[]) {
    return JSON.stringify({
        version: 4,
        model: {
            nodes: [{ id: "a", typeId: "Node" }, { id: "b", typeId: "Node" }],
            connections,
        },
    });
}

describe("subgraph relations", () => {
    test("a registered semantic link keeps its data and definition outside the channel list", () => {
        class Relation extends GraphOLink {
            @cloneable note = "";
        }
        const definition = new GraphLink(new GraphClass(), new GraphClass());
        const links = new LinkRegistry();
        links.register("Test:relation", () => new Relation(undefined, undefined, definition), { label: "Relation" });
        const host = new RuntimeGraph();
        const json = documentWith([
            { typeId: "Test:relation", from: to, to: from, data: { note: "reference" } },
            { typeId: "Core.Execution:channel", from, to, data: { initialValue: 12, delayed: true } },
        ]);
        const result = materializeSubGraphInto(host, json, () => new RuntimeNode(), id => links.create(id) ?? null);
        const [a, b] = host.nodes;
        const [relation] = b.onsc<Relation>();

        expect(result.missingLinkTypeIds).toEqual([]);
        expect(result.skipped).toEqual([]);
        expect(relation).toBeInstanceOf(Relation);
        expect(relation.class).toBe(definition);
        expect(relation.note).toBe("reference");
        expect(relation).not.toHaveProperty("slot");
        expect(relation.oini).toBe(b);
        expect(relation.ofin).toBe(a);
        expect(a.opsc()[0]).toBe(relation);
        expect(host.links).toHaveLength(1);
        expect(host.links[0]).toMatchObject({ slot: "out", toSlot: "in", delayed: true, initialValue: 12 });
        expect(host.inputs).toEqual([a]);
        expect(host.outputs).toEqual([b]);
        expect(new Session(host).requiredInputsOf(a)).toBe(0);
    });

    test("built-in Studio relations remain attached without a link registry", () => {
        const host = new RuntimeGraph();
        const json = documentWith([
            { typeId: "Core.Graph:relation", from, to, data: { type: "scene" } },
            { typeId: "Core.Graph:apply-to", from, to },
        ]);
        const result = materializeSubGraphInto(host, json, () => new RuntimeNode());
        const [a, b] = host.nodes;
        expect(result.missingLinkTypeIds).toEqual([]);
        expect(result.skipped).toEqual([]);
        expect(host.links).toEqual([]);
        expect(a.onsc()).toHaveLength(2);
        expect(a.onsc()[0].type).toBe("scene");
        expect(a.onsc()[0]).not.toBeInstanceOf(Channel);
        expect(b.opsc()[0]).toBe(a.onsc()[0]);
        expect(b.opsc(isApplyToRelation)[0]).toBeInstanceOf(ApplyTo);
        expect(b.opsc(isApplyToRelation)[0].oini).toBe(a);
    });

    test("a scene can participate in a relation without becoming a runtime node or a data source", () => {
        const scene = new GraphNode();
        const motor = new RuntimeNode();
        const host = new RuntimeGraph();
        const json = JSON.stringify({
            version: 4,
            model: {
                nodes: [{ id: "a", typeId: "Scene" }, { id: "b", typeId: "Motor" }],
                connections: [
                    { typeId: "Core.Graph:relation", from, to, data: { type: "scene" } },
                    { typeId: "Core.Execution:channel", from, to },
                ],
            },
        });
        // The engine registry also returns SceneItem, a GraphNode without fire().
        const result = materializeSubGraphInto(host, json, id => id === "Scene" ? scene as RuntimeNode : motor);
        expect(host.nodes).toEqual([motor]);
        expect(host.links).toEqual([]);
        expect(result.skipped).toHaveLength(1);
        expect(motor.opsc()).toHaveLength(1);
        expect(motor.opsc()[0].type).toBe("scene");
        expect(motor.opsc()[0].oini).toBe(scene);
        expect(scene.onsc()[0]).toBe(motor.opsc()[0]);
    });

    test.each([true, false])("an unknown type is reported and never becomes a channel (factory present: %s)", withFactory => {
        const host = new RuntimeGraph();
        const json = documentWith([
            { typeId: "Unknown:edge", from: to, to: from, data: { enabled: true, slot: "other" } },
            { typeId: "Core.Execution:channel", from, to },
        ]);
        const result = materializeSubGraphInto(host, json, () => new RuntimeNode(), withFactory ? () => null : undefined);
        const [a, b] = host.nodes;
        expect(result.missingLinkTypeIds).toEqual(["Unknown:edge"]);
        expect(result.skipped).toHaveLength(1);
        expect(result.skipped[0]).toContain("Unknown:edge");
        expect(host.links).toHaveLength(1);
        expect(host.links[0]).toBeInstanceOf(Channel);
        expect(host.links[0].oini).toBe(a);
        expect(host.links[0].ofin).toBe(b);
        expect(a.opsc()).toEqual([]);
        expect(b.onsc()).toEqual([]);
    });
});
