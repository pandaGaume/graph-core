/**
 * The pose extension point: a node stores an optional orientation and an
 * optional scale next to its position, as plain data, and exposes two
 * counters. A geometry layer computes matrices outside the graph and uses
 * the counters to know when to compute them again.
 */
import { matrix4, pose, quaternion } from "@spacexr/geometry";
import type { IPose, IPosed, Matrix4 } from "@spacexr/geometry";

import { Child, GraphNode, RuntimeNode, hasFrameVersions, type IFrameVersions, type IHasPose, type INode } from "../../src/index";

const quarterTurnAroundZ = () => quaternion.fromAxisAngleRadians({ x: 0, y: 0, z: 1 }, Math.PI / 2);

describe("optional orientation and scale", () => {
    test("are undefined by default and typed as the pose of the geometry package", () => {
        const node = new GraphNode();
        expect(node.orientation).toBeUndefined();
        expect(node.scale).toBeUndefined();
        const asPose: IPose = node;
        const asPosed: IPosed = node;
        const typed: IHasPose = node;
        expect(asPose).toBe(asPosed);
        expect(typed).toBe(node);
    });

    test("round-trip through serialize / deserialize and clone", () => {
        const a = new GraphNode(null, null, { x: 1, y: 2, z: 3 });
        a.orientation = { x: 0, y: 0, z: 1, w: 0 };
        a.scale = { x: 2, y: 2, z: 2 };
        const json = JSON.parse(JSON.stringify(a.serialize()));
        expect(json).toEqual({ position: { x: 1, y: 2, z: 3 }, orientation: { x: 0, y: 0, z: 1, w: 0 }, scale: { x: 2, y: 2, z: 2 } });

        const b = new RuntimeNode();
        b.deserialize(json);
        expect(b.orientation).toEqual({ x: 0, y: 0, z: 1, w: 0 });
        expect(b.scale).toEqual({ x: 2, y: 2, z: 2 });

        const c = a.clone();
        expect(c.orientation).toEqual(a.orientation);
        expect(c.orientation).not.toBe(a.orientation);
        expect(c.scale).toEqual(a.scale);
    });

    test("reassignment notifies under the name of the field", () => {
        const node = new GraphNode();
        const seen: string[] = [];
        node.onPropertyChanged.add((e) => seen.push(String(e.propertyName)));
        node.orientation = quarterTurnAroundZ();
        node.scale = { x: 1, y: 1, z: 3 };
        node.scale = undefined;
        expect(seen).toEqual(["orientation", "scale", "scale"]);
    });

    test("geometry composes the full pose of a node along the Child relation", () => {
        const base = new GraphNode(null, null, { x: 10, y: 0, z: 0 });
        base.orientation = quarterTurnAroundZ();
        base.scale = { x: 2, y: 2, z: 2 };
        const tip = new GraphNode(null, null, { x: 1, y: 0, z: 0 });
        tip.parent = base;

        const world = pose.worldPosition(tip);
        expect(world.x).toBeCloseTo(10, 12);
        expect(world.y).toBeCloseTo(2, 12);
        expect(world.z).toBeCloseTo(0, 12);
    });
});

describe("pose and frame versions", () => {
    test("a node exposes the counters, starting from a stable value", () => {
        const node = new GraphNode();
        expect(hasFrameVersions(node)).toBe(true);
        expect(hasFrameVersions({})).toBe(false);
        const versions: IFrameVersions = node;
        const before = versions.poseVersion;
        expect(node.position).toBeUndefined(); // reading changes nothing
        expect(versions.poseVersion).toBe(before);
    });

    test("each pose field bumps both counters, and only on a real change", () => {
        const node = new GraphNode();
        const position = { x: 1, y: 0, z: 0 };

        let pose0 = node.poseVersion;
        let frame0 = node.frameVersion;
        const moved = (): boolean => {
            const changed = node.poseVersion > pose0 && node.frameVersion > frame0;
            pose0 = node.poseVersion;
            frame0 = node.frameVersion;
            return changed;
        };

        node.position = position;
        expect(moved()).toBe(true);
        node.position = position; // same reference: nothing happened
        expect(moved()).toBe(false);
        node.orientation = quarterTurnAroundZ();
        expect(moved()).toBe(true);
        node.scale = { x: 2, y: 2, z: 2 };
        expect(moved()).toBe(true);
        node.scale = undefined;
        expect(moved()).toBe(true);
    });

    test("an in-place mutation is invisible until touchPose() declares it", () => {
        const node = new GraphNode(null, null, { x: 0, y: 0, z: 0 });
        const before = node.poseVersion;
        node.position!.x = 5;
        expect(node.poseVersion).toBe(before);
        node.touchPose();
        expect(node.poseVersion).toBeGreaterThan(before);
    });

    test("deserialize bumps the counters, although it writes into the existing vector", () => {
        const node = new GraphNode(null, null, { x: 0, y: 0, z: 0 });
        const vector = node.position;
        const before = node.poseVersion;
        node.deserialize({ position: { x: 3, y: 0, z: 0 } });
        expect(node.position).toBe(vector);
        expect(node.position).toEqual({ x: 3, y: 0, z: 0 });
        expect(node.poseVersion).toBeGreaterThan(before);

        const untouched = node.poseVersion;
        node.deserialize({ type: "anything" }); // no pose key: no bump
        expect(node.poseVersion).toBe(untouched);
    });

    test("a change of pose reaches the frame of every descendant, and nobody else", () => {
        const root = new GraphNode();
        const arm = new GraphNode();
        const tip = new RuntimeNode();
        const stranger = new GraphNode();
        arm.parent = root;
        tip.parent = arm;

        const snapshot = () => [root, arm, tip, stranger].map((n) => [n.poseVersion, n.frameVersion]);
        const before = snapshot();
        arm.position = { x: 1, y: 0, z: 0 };
        const after = snapshot();

        expect(after[0]).toEqual(before[0]); // the parent did not move
        expect(after[1]![0]).toBeGreaterThan(before[1]![0]!); // arm: own pose
        expect(after[1]![1]).toBeGreaterThan(before[1]![1]!); // arm: frame
        expect(after[2]![0]).toBe(before[2]![0]); // tip: own pose unchanged
        expect(after[2]![1]).toBeGreaterThan(before[2]![1]!); // tip: frame moved with its parent
        expect(after[3]).toEqual(before[3]);
    });

    test("attaching, re-parenting and detaching change the frame, not the pose", () => {
        const a = new GraphNode();
        const b = new GraphNode();
        const child = new GraphNode();
        const grandchild = new GraphNode();
        grandchild.parent = child;

        const pose0 = child.poseVersion;
        let frame = child.frameVersion;
        let deep = grandchild.frameVersion;
        const frameMoved = (): boolean => {
            const changed = child.frameVersion > frame && grandchild.frameVersion > deep;
            frame = child.frameVersion;
            deep = grandchild.frameVersion;
            return changed;
        };

        child.parent = a;
        expect(frameMoved()).toBe(true);
        child.parent = b;
        expect(frameMoved()).toBe(true);
        const link = child.opsc<Child>()[0]!;
        link.dispose();
        expect(child.parent).toBeUndefined();
        expect(frameMoved()).toBe(true);
        expect(child.poseVersion).toBe(pose0);
    });

    test("a subclass is told when its frame changed", () => {
        class Tracked extends GraphNode {
            public changes = 0;
            protected override onFrameChanged(): void {
                this.changes++;
            }
        }
        const root = new GraphNode();
        const tracked = new Tracked();
        tracked.parent = root;
        const before = tracked.changes;
        root.orientation = quarterTurnAroundZ();
        expect(tracked.changes).toBe(before + 1);
    });
});

describe("the extension point in use: a matrix cache kept outside the graph", () => {
    /** What a geometry layer writes: nothing of it lives in this package. */
    class WorldMatrixCache {
        public computations = 0;
        private readonly _entries = new WeakMap<object, { version: number; matrix: Matrix4 }>();

        public world(node: INode & IFrameVersions): Matrix4 {
            const entry = this._entries.get(node);
            if (entry && entry.version === node.frameVersion) {
                return entry.matrix;
            }
            this.computations++;
            const matrix = pose.worldMatrix(node, entry?.matrix);
            this._entries.set(node, { version: node.frameVersion, matrix });
            return matrix;
        }
    }

    test("recomputes exactly when the frame version moved", () => {
        const cache = new WorldMatrixCache();
        const root = new GraphNode(null, null, { x: 10, y: 0, z: 0 });
        const tip = new GraphNode(null, null, { x: 1, y: 0, z: 0 });
        tip.parent = root;

        const first = cache.world(tip);
        expect(matrix4.translation(first)).toEqual({ x: 11, y: 0, z: 0 });
        expect(cache.world(tip)).toBe(first);
        expect(cache.computations).toBe(1);

        root.position = { x: 20, y: 0, z: 0 }; // an ancestor moved
        expect(matrix4.translation(cache.world(tip))).toEqual({ x: 21, y: 0, z: 0 });
        expect(cache.computations).toBe(2);

        tip.position!.x = 2; // in place: stale until declared
        expect(matrix4.translation(cache.world(tip))).toEqual({ x: 21, y: 0, z: 0 });
        tip.touchPose();
        expect(matrix4.translation(cache.world(tip))).toEqual({ x: 22, y: 0, z: 0 });
        expect(cache.computations).toBe(3);
    });
});
