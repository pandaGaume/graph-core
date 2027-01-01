import { Graph, GraphAtt, GraphClass, GraphLink, GraphNode, GraphOLink, cloneable } from "../../src/index";

describe("Wall temperature models", () => {
    test("nodes and links can still be created and cloned without a definition", () => {
        for (const instance of [new GraphNode(), new GraphOLink()]) {
            expect(instance.class).toBeUndefined();
            expect(instance.clone().class).toBeUndefined();
        }
    });

    test("two attribute declarations describe independent numeric fields on a wall", () => {
        const wallClass = new GraphClass();
        const inner = new GraphAtt(wallClass);
        const outer = new GraphAtt(wallClass);
        inner.metadata = { name: "innerTemperature" };
        outer.metadata = { name: "outerTemperature" };

        class Wall extends GraphNode {
            @cloneable innerTemperature = 21;
            @cloneable outerTemperature = 5;
        }

        const wall = new Wall(null, null, wallClass);
        expect(wall.class).toBe(wallClass);
        expect(wall.class?.atts()).toHaveLength(2);
        expect(wall.class?.atts(att => att.metadata?.name === "innerTemperature")[0]).toBe(inner);
        expect(inner.owner).toBe(wall.class);
        expect(outer.owner).toBe(wall.class);
        expect(wall.innerTemperature - wall.outerTemperature).toBe(16);
        wall.innerTemperature = 23;
        expect(wall.outerTemperature).toBe(5);
        expect(wall.onsc()).toHaveLength(0);

        const copy = wall.clone();
        expect(copy.class).toBe(wall.class);
        expect(copy.class?.atts()[0]).toBe(inner);
        expect(copy.class?.atts()[1]).toBe(outer);
        expect(copy.serialize()).toEqual({ innerTemperature: 23, outerTemperature: 5 });
        expect(copy.serialize()).not.toHaveProperty("class");
        copy.innerTemperature = 17;
        expect(wall.innerTemperature).toBe(23);
    });

    test("Inner and Outer target one Temperature class and two distinct instances", () => {
        const wallClass = new GraphClass();
        const temperatureClass = new GraphClass();
        const value = new GraphAtt(temperatureClass);
        value.metadata = { name: "value" };
        const inner = new GraphLink(wallClass, temperatureClass);
        const outer = new GraphLink(wallClass, temperatureClass);
        inner.metadata = { name: "Inner" };
        outer.metadata = { name: "Outer" };

        class Temperature extends GraphNode {
            @cloneable value = 0;
        }

        const wall = new GraphNode(null, null, wallClass);
        const inside = new Temperature(null, null, temperatureClass);
        const outside = new Temperature(null, null, temperatureClass);
        inside.value = 21;
        outside.value = 5;
        const innerLink = new GraphOLink(wall, inside, inner);
        const outerLink = new GraphOLink(wall, outside, outer);

        expect(wall.class).toBe(wallClass);
        expect(wall.class?.nsc()).toHaveLength(2);
        expect(wall.class?.nsc(link => link.metadata?.name === "Inner")[0]).toBe(inner);
        expect(temperatureClass.psc(link => link.metadata?.name === "Outer")[0]).toBe(outer);
        expect(innerLink.class).toBe(inner);
        expect(outerLink.class).toBe(outer);
        expect(innerLink.class?.ini).toBe(wall.class);
        expect(innerLink.class?.fin).toBe(inside.class);
        expect(outerLink.class?.fin).toBe(outside.class);
        expect(inside.class).toBe(temperatureClass);
        expect(inside.class?.atts()[0]).toBe(value);
        expect(outside.class).toBe(inside.class);
        expect(inside).not.toBe(outside);
        expect(inside.value - outside.value).toBe(16);
        expect(wall.onsc(link => link.class === inner)[0]).toBe(innerLink);
        expect(wall.onsc(link => link.class === outer)[0]).toBe(outerLink);
        expect(inside.opsc()[0]).toBe(innerLink);
        expect(outside.opsc()[0]).toBe(outerLink);
        expect(wallClass.onsc()).toHaveLength(0);
        expect(temperatureClass.opsc()).toHaveLength(0);

        const detached = innerLink.clone();
        expect(detached.class).toBe(inner);
        expect(detached.oini).toBeNull();
        expect(detached.ofin).toBeNull();
        expect(detached.serialize()).not.toHaveProperty("class");

        const copy = new Graph([wall, inside, outside], [innerLink, outerLink]).clone();
        expect(copy.nodes[0]).not.toBe(wall);
        expect(copy.nodes[0].class).toBe(wallClass);
        expect(copy.nodes[1].class).toBe(temperatureClass);
        expect(copy.nodes[2].class).toBe(temperatureClass);
        expect(copy.nodes[1].class?.atts()[0]).toBe(value);
        expect(copy.links[0].class).toBe(inner);
        expect(copy.links[1].class).toBe(outer);
        expect(copy.links[0].oini).toBe(copy.nodes[0]);
        expect(copy.links[1].oini).toBe(copy.nodes[0]);
        expect(copy.links[0].ofin).toBe(copy.nodes[1]);
        expect(copy.links[1].ofin).toBe(copy.nodes[2]);
        expect(copy.nodes[1].serialize()).toEqual({ value: 21 });
        expect(copy.nodes[2].serialize()).toEqual({ value: 5 });
        copy.nodes[1].deserialize({ value: 18 });
        expect(copy.nodes[1].serialize()).toEqual({ value: 18 });
        expect(inside.value).toBe(21);
        expect(innerLink.ofin).toBe(inside);
        expect(wallClass.nsc()).toHaveLength(2);
        expect(temperatureClass.psc()).toHaveLength(2);
        expect(temperatureClass.atts()).toHaveLength(1);
    });
});
