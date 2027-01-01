/**
 * `ISession` is open: a host declares its own per-session state by
 * declaration merging and writes it on the session object. The runtime never
 * reads it, and the inner session of a nested graph accepts it like any other.
 */
import { Channel, RuntimeGraph, RuntimeNode, Session, type ISession } from "../../src/index";

interface IScene {
    gravity: number;
}

declare module "../../src/index" {
    interface ISession {
        scene?: IScene | undefined;
    }
    interface Session {
        scene?: IScene | undefined;
    }
}

class GravityProbe extends RuntimeNode {
    public seen: Array<number | undefined> = [];
    public override isReady(): boolean {
        return true;
    }
    public override fire(session: ISession): void {
        this.seen.push(session.scene?.gravity);
    }
}

describe("host state on a session", () => {
    test("is unset by default and read back by a node through ISession", () => {
        const probe = new GravityProbe();
        const session = new Session(new RuntimeGraph([probe], [], "dynamic"));
        expect(session.scene).toBeUndefined();

        session.run(0);
        session.scene = { gravity: 9.81 };
        session.run(1);
        expect(probe.seen).toEqual([undefined, 9.81]);
    });

    test("two sessions over one graph keep their own state", () => {
        const graph = new RuntimeGraph([new GravityProbe()], [], "dynamic");
        const earth = new Session(graph);
        const orbit = new Session(graph);
        earth.scene = { gravity: 9.81 };
        orbit.scene = { gravity: 0 };
        expect(earth.scene.gravity).toBe(9.81);
        expect(orbit.scene.gravity).toBe(0);
    });

    test("the inner session of a nested graph carries host state too", () => {
        const probe = new GravityProbe();
        const inner = new RuntimeGraph([probe], [], "dynamic");
        const trigger = new (class extends RuntimeNode {
            public override isReady(): boolean {
                return true;
            }
            public override fire(session: ISession): void {
                this.publishAll(session, "out", 1);
            }
        })();
        const link = new Channel(trigger, inner, "out", false, undefined, true, "in");
        const parent = new Session(new RuntimeGraph([trigger, inner], [link], "dynamic"));

        const state = parent.nodeStateOf(inner) as { internalSession?: ISession } | undefined;
        expect(state?.internalSession).toBeDefined();
        state!.internalSession!.scene = { gravity: 1.62 };
        expect(state!.internalSession!.scene).toEqual({ gravity: 1.62 });
        expect(parent.scene).toBeUndefined();
    });
});
