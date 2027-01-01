import { GraphBuilder, GraphNode, GraphOLink } from "@cyanmycelium/graph-core";
import { Channel, RuntimeNode } from "../../src/index";

describe("self-loops", () => {
    test("an ordinary node or a link holds each end exactly once", () => {
        for (const endpoint of [new GraphNode(), new GraphOLink()]) {
            const loop = new GraphOLink(endpoint, endpoint);
            endpoint.add(loop, loop);
            expect(endpoint.onsc()).toEqual([loop]);
            expect(endpoint.opsc()).toEqual([loop]);
            endpoint.remove(loop);
            expect(endpoint.onsc()).toHaveLength(0);
            expect(endpoint.opsc()).toHaveLength(0);
            endpoint.add(loop);
            loop.dispose();
            loop.dispose();
            expect(endpoint.onsc()).toHaveLength(0);
            expect(endpoint.opsc()).toHaveLength(0);
        }
    });

    test("moving one end of a loop preserves the opposite slot order", () => {
        class Probe extends RuntimeNode {
            get incoming() { return this.inputChannels("in"); }
            get outgoing() { return this.outputChannels("out"); }
        }
        const a = new Probe();
        const b = new Probe();
        const loop = new Channel(a, a, "out", false, undefined, true, "in");
        const incoming = new Channel(b, a, "out", false, undefined, true, "in");
        expect(a.incoming).toEqual([loop, incoming]);
        loop.oini = b;
        expect(a.incoming).toEqual([loop, incoming]);
        expect(a.outgoing).toHaveLength(0);
        expect(b.outgoing).toEqual([incoming, loop]);

        loop.oini = a;
        const outgoing = new Channel(a, b, "out", false, undefined, true, "in");
        loop.ofin = null;
        expect(a.outgoing).toEqual([loop, outgoing]);
        expect(a.incoming).toEqual([incoming]);
        loop.ofin = a;
        loop.dispose();
        expect(a.outgoing).toEqual([outgoing]);
        expect(a.incoming).toEqual([incoming]);
    });
});

describe("disposing a link used as an endpoint", () => {
    test("detach each incident end without disposing neighbors or disturbing the other ends", () => {
        const a = new GraphNode();
        const b = new GraphNode();
        const retired = new GraphOLink(a, b);
        const incoming = new GraphOLink(a, retired);
        const outgoing = new GraphOLink(retired, b);
        const loop = new GraphOLink(retired, retired);
        const second = new GraphOLink(a, retired);
        const open = new GraphOLink(retired);
        const observer = vi.fn();
        incoming.onPropertyChanged.add(observer);
        const previousInputs = retired.opsc();
        const previousOutputs = retired.onsc();

        retired.dispose();
        retired.dispose();

        expect(retired.oini).toBeNull();
        expect(retired.ofin).toBeNull();
        expect(previousInputs).toEqual([]);
        expect(previousOutputs).toEqual([]);
        expect(incoming.oini).toBe(a);
        expect(incoming.ofin).toBeNull();
        expect(second.ofin).toBeNull();
        expect(outgoing.oini).toBeNull();
        expect(outgoing.ofin).toBe(b);
        expect(loop.oini).toBeNull();
        expect(loop.ofin).toBeNull();
        expect(open.oini).toBeNull();
        expect(a.onsc()).toEqual([incoming, second]);
        expect(b.opsc()).toEqual([outgoing]);
        incoming.ofin = b;
        incoming.type = "still-live";
        expect(observer).toHaveBeenCalledOnce();
        expect(b.opsc()[1]).toBe(incoming);
    });

    test("disposing one side of a cycle preserves the rest of the chain", () => {
        const first = new GraphOLink();
        const second = new GraphOLink();
        const third = new GraphOLink();
        first.oini = second;
        second.oini = first;
        second.ofin = third;
        first.ofin = first;

        first.dispose();

        expect(first.onsc()).toEqual([]);
        expect(first.opsc()).toEqual([]);
        expect(second.oini).toBeNull();
        expect(second.onsc()).toEqual([]);
        expect(second.ofin).toBe(third);
        expect(third.opsc()[0]).toBe(second);
    });
});

describe("replacing a link used as an endpoint", () => {
    test("only the builder's own links are redirected", () => {
        const previous = new GraphOLink();
        const next = new GraphOLink();
        const owned = new GraphOLink(previous);
        const external = new GraphOLink(previous);
        new GraphBuilder().withLinks(previous, owned).replaceLink(previous, next);

        expect(owned.oini).toBe(next);
        expect(owned.ofin).toBeNull();
        expect(external.oini).toBe(previous);
        expect(previous.onsc()).toEqual([external]);
        expect(next.onsc()).toEqual([owned]);
    });

    test("rewires incoming, outgoing and loop ends while keeping the new link's own endpoints", () => {
        const left = new GraphNode();
        const right = new GraphNode();
        const current = new GraphOLink(left, right);
        const next = new GraphOLink(right, left);
        const incoming = new GraphOLink(left, current);
        const outgoing = new GraphOLink(current, right);
        const loop = new GraphOLink(current, current);
        const builder = new GraphBuilder().withNodes(left, right).withLinks(incoming, current, loop, outgoing);
        const graph = builder.replaceLink(current, next).build();

        expect(graph.links[1]).toBe(next);
        expect(next.oini).toBe(right);
        expect(next.ofin).toBe(left);
        expect(incoming.ofin).toBe(next);
        expect(outgoing.oini).toBe(next);
        expect(loop.oini).toBe(next);
        expect(loop.ofin).toBe(next);
        expect(next.onsc()).toHaveLength(2);
        expect(next.opsc()).toHaveLength(2);
        expect(current.onsc()).toHaveLength(0);
        expect(current.opsc()).toHaveLength(0);
        expect(current.oini).toBeNull();
        expect(current.ofin).toBeNull();
    });
});
