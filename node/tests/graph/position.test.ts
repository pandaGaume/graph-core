/**
 * The spatial contract of this package: a graph node may carry ONE optional
 * position, an `ICartesian3` as plain data. No matrix, no orientation, no
 * transform cache: a geometry package computes those from the position and
 * from the `Child` relation.
 */
import { pose, quaternion } from "@spacexr/geometry";
import type { ICartesian3 as GeometryCartesian3, IPosed } from "@spacexr/geometry";

import { Child, Graph, GraphNode, GraphNodeBuilder, RuntimeNode, hasPosition, isCartesian3, isNode, type ICartesian3, type IHasPosition, type INode } from "../../src/index";

/** What another package declares on its own side, with no import from here. */
interface IForeignCartesian3 {
    x: number;
    y: number;
    z: number;
}
interface IForeignPlaced {
    position?: IForeignCartesian3 | undefined;
    parent?: IForeignPlaced | undefined;
}

describe("optional ICartesian3 position", () => {
    test("is undefined by default: a non-spatial node carries nothing", () => {
        const node = new GraphNode();
        expect(node.position).toBeUndefined();
        expect(hasPosition(node)).toBe(false);
        expect(isNode(node)).toBe(true);
        expect(node.serialize()).toEqual({ type: undefined, position: undefined });
        expect(JSON.parse(JSON.stringify(node.serialize()))).toEqual({});
    });

    test("accepts a plain object, by the constructor, the setter and the builder", () => {
        const byConstructor = new GraphNode(null, null, { x: 1, y: 2, z: 3 });
        expect(byConstructor.position).toEqual({ x: 1, y: 2, z: 3 });

        const bySetter = new RuntimeNode();
        bySetter.position = { x: 4, y: 5, z: 6 };
        expect(hasPosition(bySetter)).toBe(true);

        const built = new GraphNodeBuilder().withPosition({ x: 7, y: 8, z: 9 }).build();
        expect(built.position).toEqual({ x: 7, y: 8, z: 9 });

        const graph = new Graph([], [], [], [], [], null, null, { x: 0, y: 0, z: 1 });
        expect(graph.position).toEqual({ x: 0, y: 0, z: 1 });
    });

    test("is structurally a foreign { x, y, z }, in both directions", () => {
        const foreign: IForeignCartesian3 = { x: 1, y: 2, z: 3 };
        const node = new GraphNode();
        node.position = foreign; // a foreign value is a position
        const back: IForeignCartesian3 | undefined = node.position; // and a position is a foreign value
        expect(back).toBe(foreign);

        const placed: IForeignPlaced = node; // a node is a foreign "placed" item
        const typed: IHasPosition = node;
        expect(placed.position).toBe(typed.position);
    });

    test("round-trips through serialize / deserialize and clone", () => {
        const a = new GraphNode(null, null, { x: 1.5, y: -2, z: 3 });
        const json = JSON.parse(JSON.stringify(a.serialize()));
        expect(json).toEqual({ position: { x: 1.5, y: -2, z: 3 } });

        const b = new GraphNode();
        b.deserialize(json);
        expect(b.position).toEqual({ x: 1.5, y: -2, z: 3 });

        const c = a.clone();
        expect(c.position).toEqual(a.position);
        expect(c.position).not.toBe(a.position); // a copy, not a shared vector
    });

    test("reassignment notifies, in-place mutation does not", () => {
        const node = new GraphNode(null, null, { x: 0, y: 0, z: 0 });
        const seen: string[] = [];
        node.onPropertyChanged.add((e) => seen.push(String(e.propertyName)));

        node.position!.x = 10; // invisible to the setter
        expect(seen).toEqual([]);

        node.position = { x: 1, y: 1, z: 1 };
        node.position = undefined;
        expect(seen).toEqual(["position", "position"]);
    });

    test("isCartesian3 refuses partial or non numeric shapes", () => {
        expect(isCartesian3({ x: 1, y: 2, z: 3 })).toBe(true);
        expect(isCartesian3({ x: 1, y: 2 })).toBe(false);
        expect(isCartesian3({ x: "1", y: 2, z: 3 })).toBe(false);
        expect(isCartesian3(null)).toBe(false);
        expect(isNode({ position: { x: 1, y: 2 }, onsc: () => [], opsc: () => [] })).toBe(false);
    });
});

describe("Child relation, the hierarchy a transform tree reads", () => {
    test("parent and children are derived from Child links", () => {
        const root = new GraphNode(null, null, { x: 10, y: 0, z: 0 });
        const arm = new GraphNode(null, null, { x: 0, y: 1, z: 0 });
        const tip = new GraphNode();

        arm.parent = root;
        const link = new Child(arm, tip);

        expect(arm.parent).toBe(root);
        expect(tip.parent).toBe(arm);
        expect(root.children).toEqual([arm]);
        expect(link.type).toBe("child");

        // What a geometry package does with it: walk up, summing positions.
        const world: ICartesian3 = { x: 0, y: 0, z: 0 };
        for (let n: INode | undefined = tip; n; n = (n as GraphNode).parent) {
            world.x += n.position?.x ?? 0;
            world.y += n.position?.y ?? 0;
            world.z += n.position?.z ?? 0;
        }
        expect(world).toEqual({ x: 10, y: 1, z: 0 });
    });

    test("a node has one parent: re-parenting replaces the relation", () => {
        const a = new GraphNode();
        const b = new GraphNode();
        const child = new GraphNode();
        child.parent = a;
        child.parent = b;
        expect(child.parent).toBe(b);
        expect(a.children).toEqual([]);
        child.parent = undefined;
        expect(child.parent).toBeUndefined();
        expect(b.children).toEqual([]);
    });
});

describe("@spacexr/geometry on graph nodes", () => {
    test("the position type is the one of the geometry package", () => {
        const fromGeometry: GeometryCartesian3 = { x: 1, y: 2, z: 3 };
        const node = new GraphNode(null, null, fromGeometry);
        const back: GeometryCartesian3 | undefined = node.position;
        expect(back).toBe(fromGeometry);
        expect(isCartesian3(fromGeometry)).toBe(true);
    });

    test("a node is a posed item: geometry reads and moves it through the Child relation", () => {
        const root = new GraphNode(null, null, { x: 10, y: 0, z: 0 });
        const arm = new RuntimeNode();
        const tip = new GraphNode(null, null, { x: 1, y: 0, z: 0 });
        arm.parent = root;
        tip.parent = arm;
        const posed: IPosed = tip;

        const seen: string[] = [];
        arm.onPropertyChanged.add((e) => seen.push(String(e.propertyName)));

        pose.translate(arm, { x: 0, y: 2, z: 0 });
        expect(pose.worldPosition(posed)).toEqual({ x: 11, y: 2, z: 0 });
        expect(seen).toEqual(["position"]);

        expect(pose.setWorldPosition(tip, { x: 0, y: 0, z: 0 })).toBe(true);
        expect(tip.position).toEqual({ x: -10, y: -2, z: 0 });
        expect(pose.worldDistance(root, tip)).toBe(10);
    });

    test("orientation stays outside the graph: a subclass may add it for geometry to use", () => {
        class Turned extends GraphNode {
            public orientation = quaternion.fromAxisAngleRadians({ x: 0, y: 0, z: 1 }, Math.PI / 2);
        }
        const base = new Turned(null, null, { x: 10, y: 0, z: 0 });
        const child = new GraphNode(null, null, { x: 1, y: 0, z: 0 });
        child.parent = base;

        const world = pose.worldPosition(child);
        expect(world.x).toBeCloseTo(10, 12);
        expect(world.y).toBeCloseTo(1, 12);
        expect(world.z).toBeCloseTo(0, 12);
    });
});
