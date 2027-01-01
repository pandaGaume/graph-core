import { pose, quaternion } from "@spacexr/geometry";
import type { IPose, IPosed } from "@spacexr/geometry";

import { Child, GraphNode, SpatialGraphNode, type ISpatialNode } from "@cyanmycelium/graph-core";
import { RuntimeNode } from "../../src/index";

const quarterTurnAroundZ = () => quaternion.fromAxisAngleRadians({ x: 0, y: 0, z: 1 }, Math.PI / 2);

describe("optional orientation and scale", () => {
    test("plain graph and runtime nodes have no pose", () => {
        for (const node of [new GraphNode(), new RuntimeNode()]) {
            for (const key of ["position", "orientation", "scale"]) {
                expect(key in node).toBe(false);
            }
            const data = node.serialize();
            expect(data).not.toHaveProperty("position");
            expect(data).not.toHaveProperty("orientation");
            expect(data).not.toHaveProperty("scale");
        }
    });

    test("are undefined by default and typed as the pose of the geometry package", () => {
        const node = new SpatialGraphNode();
        expect(node.orientation).toBeUndefined();
        expect(node.scale).toBeUndefined();
        const asPose: IPose = node;
        const asPosed: IPosed = node;
        const typed: ISpatialNode = node;
        expect(asPose).toBe(asPosed);
        expect(typed).toBe(node);
    });

    test("round-trip through serialize / deserialize and clone", () => {
        const a = new SpatialGraphNode(null, null, { x: 1, y: 2, z: 3 });
        a.orientation = { x: 0, y: 0, z: 1, w: 0 };
        a.scale = { x: 2, y: 2, z: 2 };
        const json = JSON.parse(JSON.stringify(a.serialize()));
        expect(json).toEqual({ position: { x: 1, y: 2, z: 3 }, orientation: { x: 0, y: 0, z: 1, w: 0 }, scale: { x: 2, y: 2, z: 2 } });

        const b = new SpatialGraphNode();
        b.deserialize(json);
        expect(b.orientation).toEqual({ x: 0, y: 0, z: 1, w: 0 });
        expect(b.scale).toEqual({ x: 2, y: 2, z: 2 });

        const c = a.clone();
        expect(c.orientation).toEqual(a.orientation);
        expect(c.orientation).not.toBe(a.orientation);
        expect(c.scale).toEqual(a.scale);
    });

    test("reassignment notifies under the name of the field", () => {
        const node = new SpatialGraphNode();
        const seen: string[] = [];
        node.onPropertyChanged.add((e) => seen.push(String(e.propertyName)));
        node.orientation = quarterTurnAroundZ();
        node.scale = { x: 1, y: 1, z: 3 };
        node.scale = node.scale;
        node.scale = undefined;
        expect(seen).toEqual(["orientation", "scale", "scale"]);
    });

    test("geometry composes the full pose of a node along the Child relation", () => {
        const base = new SpatialGraphNode(null, null, { x: 10, y: 0, z: 0 });
        base.orientation = quarterTurnAroundZ();
        base.scale = { x: 2, y: 2, z: 2 };
        const tip = new SpatialGraphNode(null, null, { x: 1, y: 0, z: 0 });
        tip.parent = base;

        const world = pose.worldPosition(tip);
        expect(world.x).toBeCloseTo(10, 12);
        expect(world.y).toBeCloseTo(2, 12);
        expect(world.z).toBeCloseTo(0, 12);
    });
});

describe("reading a pose through the graph hierarchy", () => {
    test("restoring an existing position updates it in place", () => {
        const position = { x: 1, y: 2, z: 3 };
        const node = new SpatialGraphNode(null, null, position);
        node.deserialize({ position: { x: 4, y: 5, z: 6 } });
        expect(node.position).toBe(position);
        expect(position).toEqual({ x: 4, y: 5, z: 6 });
        node.deserialize({ name: "unrelated" });
        expect(node.position).toBe(position);
    });

    test("a logical intermediary carries the parent relation through edits, reparenting and detach", () => {
        const position = { x: 10, y: 0, z: 0 };
        const root = new SpatialGraphNode(null, null, position);
        const group = new GraphNode();
        const tip = new SpatialGraphNode(null, null, { x: 1, y: 0, z: 0 });
        new Child(root, group);
        tip.parent = group;
        expect(pose.worldPosition(tip).x).toBe(11);
        position.x = 20;
        expect(pose.worldPosition(tip).x).toBe(21);
        root.deserialize({ position: { x: 30, y: 0, z: 0 } });
        expect(pose.worldPosition(tip).x).toBe(31);
        group.parent = new SpatialGraphNode(null, null, { x: -3, y: 0, z: 0 });
        expect(pose.worldPosition(tip).x).toBe(-2);
        group.parent = undefined;
        expect(pose.worldPosition(tip).x).toBe(1);
        expect(tip.position).toEqual({ x: 1, y: 0, z: 0 });
    });
});
