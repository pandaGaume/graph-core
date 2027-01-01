/**
 * `metadata` on every graph item: name, display name, description, MCP
 * grammar and its translations.
 *
 * It is not a `@cloneable` field, on purpose: `deserialize()` merges
 * object fields into the live value with `Object.assign`, and
 * `serializeField()` copies one level only. Metadata must instead be
 * replaced as a whole on load (a translation absent from the file must not
 * survive from before) and copied deeply both ways (a snapshot must not
 * share objects with the live item).
 */
import { cloneable, Graph, GraphItem, GraphNode, GraphOLink, hasMetadata, IMetadata, PropertyChangedEventArgs } from "../../src/index";

class Knob extends GraphItem {
    @cloneable public gain: number = 1;
}

function full(): IMetadata {
    return {
        name: "rs385-pitch-sweep",
        displayName: "RS-385 pitch sweep",
        description: "DC motor on a tilting bench.",
        grammar: { description: "Simulates a motor.", instructions: "Set the pitch, then run." },
        grammars: { fr: { description: "Simule un moteur.", instructions: "Réglez le pitch, puis lancez." } },
        extensions: { "io.cyanmycelium/owner": { team: "lab" } },
    };
}

/** Every `metadata` notification an item fires, in order. */
function watch(item: GraphItem): PropertyChangedEventArgs<unknown, unknown>[] {
    const seen: PropertyChangedEventArgs<unknown, unknown>[] = [];
    item.onPropertyChanged.add((e) => {
        if (e.propertyName === "metadata") seen.push(e);
    });
    return seen;
}

describe("metadata: serialize", () => {
    test("an item without metadata writes no metadata key", () => {
        expect(new Knob().serialize()).not.toHaveProperty("metadata");
    });

    test("writes the whole metadata next to the @cloneable fields", () => {
        const item = new Knob();
        item.gain = 2;
        item.metadata = full();
        const out = item.serialize();
        expect(out.gain).toBe(2);
        expect(out.metadata).toEqual(full());
    });

    test("the snapshot shares no object with the item, at any depth", () => {
        const item = new Knob();
        item.metadata = full();
        const out = item.serialize().metadata as IMetadata;
        expect(out).not.toBe(item.metadata);
        expect(out.grammar).not.toBe(item.metadata!.grammar);
        expect(out.grammars).not.toBe(item.metadata!.grammars);
        expect(out.grammars!.fr).not.toBe(item.metadata!.grammars!.fr);
        expect(out.extensions).not.toBe(item.metadata!.extensions);

        out.grammars!.fr!.description = "changed";
        (out.extensions!["io.cyanmycelium/owner"] as { team: string }).team = "changed";
        expect(item.metadata).toEqual(full());
    });

    test("survives JSON.stringify and JSON.parse unchanged", () => {
        const item = new Knob();
        item.metadata = full();
        expect(JSON.parse(JSON.stringify(item.serialize())).metadata).toEqual(full());
    });
});

describe("metadata: deserialize", () => {
    test("round-trips through JSON into a fresh item", () => {
        const a = new Knob();
        a.metadata = full();
        const b = new Knob();
        b.deserialize(JSON.parse(JSON.stringify(a.serialize())));
        expect(b.metadata).toEqual(full());
    });

    test("replaces the metadata as a whole: no field survives from before", () => {
        const item = new Knob();
        item.metadata = full();
        item.deserialize({ metadata: { name: "other", grammar: { description: "Only this." } } });
        expect(item.metadata).toEqual({ name: "other", grammar: { description: "Only this." } });
        expect(item.metadata).not.toHaveProperty("grammars");
        expect(item.metadata).not.toHaveProperty("displayName");
    });

    test("replaces a translation as a whole: no field comes from grammar or from before", () => {
        const item = new Knob();
        item.metadata = full();
        item.deserialize({ metadata: { grammar: { description: "en", instructions: "en" }, grammars: { fr: { description: "fr" } } } });
        expect(item.metadata!.grammars!.fr).toEqual({ description: "fr" });
    });

    test("keeps the metadata when the blob has no metadata key (older files)", () => {
        const item = new Knob();
        item.metadata = full();
        item.deserialize({ gain: 3 });
        expect(item.gain).toBe(3);
        expect(item.metadata).toEqual(full());
    });

    test("clears the metadata on an explicit null", () => {
        const item = new Knob();
        item.metadata = full();
        item.deserialize({ metadata: null });
        expect(item.metadata).toBeUndefined();
    });

    test.each([["a string", "name"], ["a number", 42], ["a boolean", true]])("clears the metadata when the stored value is %s", (_label, stored) => {
        const item = new Knob();
        item.metadata = full();
        item.deserialize({ metadata: stored });
        expect(item.metadata).toBeUndefined();
    });

    test("the loaded metadata shares no object with the blob", () => {
        const blob = { metadata: full() };
        const item = new Knob();
        item.deserialize(blob);
        blob.metadata.grammar!.description = "changed";
        blob.metadata.grammars!.fr!.description = "changed";
        expect(item.metadata).toEqual(full());
    });

    test("ignores a blob that is not an object", () => {
        const item = new Knob();
        item.metadata = full();
        item.deserialize(null);
        item.deserialize("metadata");
        expect(item.metadata).toEqual(full());
    });

    test("restores metadata on a node and keeps the pose path working", () => {
        const a = new GraphNode();
        a.metadata = full();
        const b = new GraphNode();
        b.deserialize(JSON.parse(JSON.stringify(a.serialize())));
        expect(b.metadata).toEqual(full());
    });
});

describe("metadata: clone", () => {
    test("an item without metadata clones without metadata", () => {
        expect(new Knob().clone().metadata).toBeUndefined();
    });

    test("copies the metadata deeply", () => {
        const item = new Knob();
        item.metadata = full();
        const copy = item.clone();
        expect(copy.metadata).toEqual(full());
        expect(copy.metadata).not.toBe(item.metadata);
        copy.metadata!.grammars!.fr!.description = "changed";
        expect(item.metadata).toEqual(full());
    });

    test("a node, a link and a graph each keep their own metadata", () => {
        const from = new GraphNode();
        const to = new GraphNode();
        const link = new GraphOLink(from, to);
        const graph = new Graph([from, to], [link]);
        from.metadata = { name: "from" };
        link.metadata = { name: "link" };
        graph.metadata = full();

        const copy = graph.clone() as Graph<GraphNode, GraphOLink>;
        expect(copy.metadata).toEqual(full());
        expect(copy.metadata).not.toBe(graph.metadata);
        expect(copy.nodes[0]!.metadata).toEqual({ name: "from" });
        expect(copy.nodes[1]!.metadata).toBeUndefined();
        expect(copy.links[0]!.metadata).toEqual({ name: "link" });
    });
});

describe("metadata: notifications", () => {
    test("setting it notifies metadata with the old and new values", () => {
        const item = new Knob();
        const seen = watch(item);
        const first = full();
        item.metadata = first;
        item.metadata = undefined;
        expect(seen.map((e) => [e.oldValue, e.newValue])).toEqual([
            [undefined, first],
            [first, undefined],
        ]);
    });

    test("setting the same object again does not notify", () => {
        const item = new Knob();
        const value = full();
        item.metadata = value;
        const seen = watch(item);
        item.metadata = value;
        expect(seen).toHaveLength(0);
    });

    test("deserialize notifies once when it loads metadata, and not when the key is absent", () => {
        const item = new Knob();
        const seen = watch(item);
        item.deserialize({ gain: 2 });
        expect(seen).toHaveLength(0);
        item.deserialize({ metadata: full() });
        expect(seen).toHaveLength(1);
        expect(seen[0]!.newValue).toEqual(full());
    });
});

describe("hasMetadata", () => {
    test("is true for an item or an object carrying a metadata object", () => {
        const item = new Knob();
        item.metadata = { name: "x" };
        expect(hasMetadata(item)).toBe(true);
        expect(hasMetadata({ metadata: {} })).toBe(true);
    });

    test.each([
        ["null", null],
        ["undefined", undefined],
        ["a string", "metadata"],
        ["an item without metadata", new Knob()],
        ["metadata set to null", { metadata: null }],
        ["metadata set to a string", { metadata: "x" }],
    ])("is false for %s", (_label, value) => {
        expect(hasMetadata(value)).toBe(false);
    });
});
