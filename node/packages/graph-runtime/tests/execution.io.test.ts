import { GraphNode, GraphOLink } from "@cyanmycelium/graph-core";
import { Channel, RuntimeGraph, RuntimeNode, Session } from "../src/index.js";
import { publishToFirstOutput } from "../src/index.js";

describe("publishToFirstOutput", () => {
    test("a descriptive relation before the first channel leaves fan-out in attachment order", () => {
        const source = new RuntimeNode(), a = new RuntimeNode(), b = new RuntimeNode();
        new GraphOLink(source, new GraphNode());
        const first = new Channel(source, a, 0, false, undefined, true, "left");
        const other = new Channel(source, b, "0");
        const last = new Channel(source, b, 0, false, undefined, true, "right");
        const session = new Session(new RuntimeGraph([source, a, b], [other, last, first]));

        expect(publishToFirstOutput(session, source, 7)).toBe(true);
        expect(session.queue).toEqual([
            { kind: "linkRef", linkIndex: 2, value: 7 },
            { kind: "linkRef", linkIndex: 1, value: 7 },
        ]);
    });

    test("a channel outside the session cannot select another output", () => {
        const source = new RuntimeNode(), sink = new RuntimeNode();
        new Channel(source, sink, "other");
        const first = new Channel(source, sink, "out");
        const other = new Channel(source, sink, "other");
        const session = new Session(new RuntimeGraph([source, sink], [first, other]));

        expect(publishToFirstOutput(session, source, 11)).toBe(true);
        expect(session.queue).toEqual([{ kind: "linkRef", linkIndex: 0, value: 11 }]);
    });

    test("a disabled first channel still selects its slot without falling through to the next port", () => {
        const source = new RuntimeNode(), a = new RuntimeNode(), b = new RuntimeNode();
        const first = new Channel(source, a, "out");
        const other = new Channel(source, a, "other");
        const last = new Channel(source, b, "out");
        const session = new Session(new RuntimeGraph([source, a, b], [first, other, last]));
        first.enabled = false;
        expect(publishToFirstOutput(session, source, 3)).toBe(true);
        last.enabled = false;
        expect(publishToFirstOutput(session, source, 4)).toBe(false);
        expect(session.queue).toEqual([{ kind: "linkRef", linkIndex: 2, value: 3 }]);
    });
});
