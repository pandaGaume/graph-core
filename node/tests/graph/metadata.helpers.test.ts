/**
 * The helpers of graph.metadata.ts: locale lookup, check, partial update and
 * JSON Schema. The storage on `GraphItem` is covered by metadata.test.ts.
 */
import {
    checkMetadata,
    grammarFor,
    IMetadata,
    MCP_GRAMMAR_FIELDS,
    METADATA_FIELDS,
    METADATA_JSON_SCHEMA,
    updateMetadata,
} from "../../src/index";
import * as model from "../../src/model";

const FULL: IMetadata = {
    name: "pitch-sweep",
    displayName: "Pitch sweep",
    description: "Motor current over a sweep of the shaft pitch.",
    grammar: { description: "Sweeps the pitch.", instructions: "Set pitch, then run." },
    grammars: { fr: { description: "Balaye l'inclinaison." }, "fr-CA": { instructions: "Régler pitch." } },
    extensions: { "acme:origin": "report" },
};

describe("grammarFor", () => {
    it("takes the exact code, then the language, then grammar", () => {
        expect(grammarFor(FULL, "fr-CA")).toEqual({ instructions: "Régler pitch." });
        expect(grammarFor(FULL, "fr-BE")).toEqual({ description: "Balaye l'inclinaison." });
        expect(grammarFor(FULL, "fr")).toEqual({ description: "Balaye l'inclinaison." });
        expect(grammarFor(FULL, "de")).toBe(FULL.grammar);
        expect(grammarFor(FULL)).toBe(FULL.grammar);
    });

    it("never merges a translation with grammar", () => {
        expect(grammarFor(FULL, "fr")!.instructions).toBeUndefined();
    });

    it("returns undefined when nothing applies", () => {
        expect(grammarFor(undefined, "fr")).toBeUndefined();
        expect(grammarFor({ name: "x" }, "fr")).toBeUndefined();
        expect(grammarFor({ grammars: { fr: { description: "fr" } } }, "de")).toBeUndefined();
    });
});

describe("checkMetadata", () => {
    it("accepts a full value and an empty one", () => {
        expect(checkMetadata(FULL)).toEqual([]);
        expect(checkMetadata({})).toEqual([]);
        expect(checkMetadata({ grammar: {} })).toEqual([]);
    });

    it.each([
        [null, ["metadata must be an object"]],
        [[], ["metadata must be an object"]],
        [{ skill: "x" }, ['unknown field "skill"; fields are name, displayName, description, grammar, grammars, extensions']],
        [{ name: "two words" }, ["name must be a non-empty identifier with no whitespace"]],
        [{ name: "" }, ["name must be a non-empty identifier with no whitespace"]],
        [{ displayName: 3 }, ["displayName must be a string"]],
        [{ grammar: "text" }, ["grammar must be an object { description, instructions }"]],
        [{ grammar: { description: "a", steps: "b" } }, ['grammar: unknown field "steps"; fields are description, instructions']],
        [{ grammars: { fr: { instructions: 1 } } }, ["grammars.fr.instructions must be a string"]],
        [{ grammars: [] }, ["grammars must be an object keyed by locale code"]],
        [{ grammars: { "": {} } }, ["grammars: a locale code is empty"]],
        [{ extensions: "x" }, ["extensions must be an object"]],
        [{ name: 1, grammar: 1 }, ["name must be a string", "grammar must be an object { description, instructions }"]],
    ])("refuses %j", (value, problems) => {
        expect(checkMetadata(value)).toEqual(problems);
    });
});

describe("updateMetadata", () => {
    it("replaces the fields given, keeps the others, and null removes one", () => {
        const next = updateMetadata(FULL, { displayName: "Sweep", grammar: { description: "Only this" }, extensions: null });
        expect(next).toEqual({ ...FULL, displayName: "Sweep", grammar: { description: "Only this" }, extensions: undefined });
        expect(next && "extensions" in next).toBe(false);
    });

    it("returns undefined when no field is left, and starts from nothing", () => {
        expect(updateMetadata({ name: "a" }, { name: null })).toBeUndefined();
        expect(updateMetadata(undefined, { name: "a" })).toEqual({ name: "a" });
        expect(updateMetadata(undefined, {})).toBeUndefined();
    });

    it("ignores undefined, modifies neither argument and shares no object", () => {
        const current = structuredClone(FULL);
        const patch = { grammars: { de: { description: "de" } }, name: undefined };
        const next = updateMetadata(current, patch)!;
        expect(current).toEqual(FULL);
        expect(next.name).toBe(FULL.name);
        next.grammars!.de!.description = "changed";
        next.grammar!.instructions = "changed";
        expect(patch.grammars.de.description).toBe("de");
        expect(current.grammar!.instructions).toBe(FULL.grammar!.instructions);
    });
});

describe("constants and entry points", () => {
    it("lists the fields of the interfaces, and the schema covers them", () => {
        expect(Object.keys(METADATA_JSON_SCHEMA.properties)).toEqual([...METADATA_FIELDS]);
        expect(Object.keys(METADATA_JSON_SCHEMA.properties.grammar.properties)).toEqual([...MCP_GRAMMAR_FIELDS]);
    });

    it("are exported by the model entry too", () => {
        for (const name of ["hasMetadata", "grammarFor", "checkMetadata", "updateMetadata", "METADATA_JSON_SCHEMA", "MCP_GRAMMAR_JSON_SCHEMA"]) {
            expect(typeof (model as Record<string, unknown>)[name]).not.toBe("undefined");
        }
    });
});
