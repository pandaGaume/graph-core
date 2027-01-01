import { ONTOLOGY } from "../src";

describe("ONTOLOGY registry", () => {
    test("seeds no named binding relation: the plugins register theirs", () => {
        for (const id of ["scene", "solver", "atmosphere", "shared"]) {
            expect(ONTOLOGY.has(id)).toBe(false);
        }
        expect(ONTOLOGY.bindingRelationIds()).toEqual([]);
    });

    test("seeds the structural relations, which are not binding relations", () => {
        for (const id of ["child", "applyTo"]) {
            expect(ONTOLOGY.has(id)).toBe(true);
            expect(ONTOLOGY.isBindingRelation(id)).toBe(false);
        }
    });

    test("isBindingRelation is false for data / unknown / undefined ids", () => {
        expect(ONTOLOGY.isBindingRelation("float")).toBe(false);
        expect(ONTOLOGY.isBindingRelation("not-registered")).toBe(false);
        expect(ONTOLOGY.isBindingRelation(undefined)).toBe(false);
    });

    test("register + isA walks the superType chain; structural relations are NOT binding", () => {
        ONTOLOGY.register({ id: "structural" });
        ONTOLOGY.register({ id: "part", superType: "structural" });
        ONTOLOGY.register({ id: "child", superType: "structural" });
        expect(ONTOLOGY.isA("part", "structural")).toBe(true);
        expect(ONTOLOGY.isA("child", "structural")).toBe(true);
        expect(ONTOLOGY.isA("part", "scene")).toBe(false);
        // A structural relation (part/child) is a separate category from the
        // binding-relation (config-link) family: it must NOT render as a config
        // cable, so isBindingRelation stays false.
        expect(ONTOLOGY.isBindingRelation("part")).toBe(false);
    });
});
