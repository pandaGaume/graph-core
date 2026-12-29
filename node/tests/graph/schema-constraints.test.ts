import {
    GraphAtt, GraphClass, GraphLink, GraphNode, GraphOLink, checkInstance, checkSchema, isA,
    type IAtt, type IClass, type ILink,
} from "../../src/model";

function instance(definition: IClass) {
    return new GraphNode(null, null, definition);
}

describe("native schema constraints", () => {
    test("a diamond inherits each rule once and keeps all three declaration lists local", () => {
        const wall: IClass = new GraphClass(), temperature = new GraphClass();
        const left = new GraphClass(), right = new GraphClass(), insulated = new GraphClass();
        left.extends = [wall];
        right.extends = [wall];
        insulated.extends = [left, right];
        const thickness: IAtt = new GraphAtt(wall);
        thickness.metadata = { name: "thickness" };
        thickness.required = true;
        const inner: ILink = new GraphLink(wall, temperature);
        inner.minOut = 1;
        new GraphLink(temperature, wall);
        const local = new GraphAtt(insulated);

        expect(isA(insulated, insulated)).toBe(true);
        expect(isA(insulated, wall)).toBe(true);
        expect(isA(insulated, right)).toBe(true);
        expect(isA(wall, insulated)).toBe(false);
        expect(checkSchema(insulated)).toEqual([]);
        const item = instance(insulated);
        expect(checkInstance(item)).toHaveLength(2);
        Object.assign(item, { thickness: 0 });
        new GraphOLink(item, instance(temperature), inner);
        expect(checkInstance(item)).toEqual([]);
        expect(insulated.atts()).toEqual([local]);
        expect(insulated.nsc()).toEqual([]);
        expect(insulated.psc()).toEqual([]);
        expect(wall.atts()).toEqual([thickness]);
        expect(wall.nsc()).toEqual([inner]);
        expect(wall.psc()).toHaveLength(1);
    });

    test("cycles are diagnosed separately from shared ancestors and can be repaired", () => {
        const a = new GraphClass(), b = new GraphClass(), c = new GraphClass();
        a.extends = [b];
        b.extends = [c];
        c.extends = [a];
        expect(checkSchema(a).join()).toMatch(/cycle/i);
        expect(isA(a, new GraphClass())).toBe(false);
        c.extends = [c];
        expect(checkSchema(a).join()).toMatch(/cycle/i);
        c.extends = undefined;
        expect(checkSchema(a)).toEqual([]);
        b.extends = [];
        expect(isA(a, c)).toBe(false);
    });

    test("deep inheritance does not depend on the JavaScript call stack", () => {
        const root = new GraphClass();
        let last = root;
        for (let i = 0; i < 10_000; i++) {
            const next = new GraphClass();
            next.extends = [last];
            last = next;
        }
        expect(isA(last, root)).toBe(true);
        root.extends = [last];
        expect(checkSchema(last).join()).toMatch(/cycle/i);
    });

    test("required fields use the native value, including falsy values", () => {
        const wall = new GraphClass(), field = new GraphAtt(wall);
        const item = Object.assign(instance(wall), { thickness: undefined as unknown });
        expect(checkInstance(item)).toEqual([]);
        field.required = true;
        expect(checkSchema(wall).join()).toMatch(/name/);
        field.metadata = { name: "thickness" };
        for (const value of [undefined, null]) {
            item.thickness = value;
            expect(checkInstance(item).join()).toContain("thickness");
        }
        for (const value of [0, false, ""]) {
            item.thickness = value;
            expect(checkInstance(item)).toEqual([]);
        }
        field.required = false;
        item.thickness = undefined;
        expect(checkInstance(item)).toEqual([]);
    });

    test("a native getter can supply a required field, an inherited method cannot", () => {
        class Panel extends GraphNode {
            public get thickness(): number { return 0; }
        }
        const wall = new GraphClass(), field = new GraphAtt(wall);
        const panel = new Panel(null, null, wall);
        field.required = true;
        field.metadata = { name: "thickness" };
        expect(checkInstance(panel)).toEqual([]);
        field.metadata = { name: "clone" };
        expect(checkInstance(panel).join()).toContain("clone");
    });

    test("ordinary fields named oini and ofin do not turn a class declaration into a link", () => {
        const item = Object.assign(instance(new GraphClass()), { oini: null, ofin: null });
        expect(checkInstance(item)).toEqual([]);
    });

    test("each bound must be a nonnegative integer and each minimum must fit its maximum", () => {
        const wall = new GraphClass(), inner = new GraphLink(wall, new GraphClass());
        for (const key of ["minOut", "maxOut", "minIn", "maxIn"] as const) {
            for (const invalid of [-1, 0.5, Infinity, NaN]) {
                inner[key] = invalid;
                expect(checkSchema(wall).join()).toContain(key);
                expect(checkSchema(inner).join()).toContain(key);
            }
            inner[key] = 0;
        }
        expect(checkSchema(wall)).toEqual([]);
        inner.minOut = 1;
        inner.minIn = 1;
        expect(checkSchema(wall)).toHaveLength(2);
        inner.maxOut = undefined;
        inner.maxIn = undefined;
        expect(checkSchema(wall)).toEqual([]);
    });

    test("counts use the exact declaration and inherited bounds at each end", () => {
        const wall = new GraphClass(), temperature = new GraphClass();
        const insulated = new GraphClass(), measured = new GraphClass();
        insulated.extends = [wall];
        measured.extends = [temperature];
        const inner = new GraphLink(wall, temperature), outer = new GraphLink(wall, temperature);
        inner.metadata = { name: "Inner" };
        inner.minOut = 1;
        inner.maxOut = 2;
        inner.minIn = 1;
        inner.maxIn = 1;
        const w = instance(insulated), t = instance(measured);
        new GraphOLink(w, t, outer);
        new GraphOLink(w, t);
        expect(checkInstance(w).join()).toMatch(/Inner.*minOut/);
        expect(checkInstance(t).join()).toMatch(/Inner.*minIn/);
        const first = new GraphOLink(w, t, inner);
        expect(checkInstance(first)).toEqual([]);
        expect(checkInstance(w)).toEqual([]);
        expect(checkInstance(t)).toEqual([]);
        const second = new GraphOLink(w, t, inner);
        expect(checkInstance(w)).toEqual([]);
        expect(checkInstance(t).join()).toContain("maxIn");
        second.ofin = instance(temperature);
        expect(checkInstance(t)).toEqual([]);
        const third = new GraphOLink(w, instance(temperature), inner);
        expect(checkInstance(w).join()).toContain("maxOut");
        third.dispose();
        expect(checkInstance(w)).toEqual([]);
        inner.maxIn = 0;
        inner.minIn = 0;
        expect(checkInstance(t).join()).toContain("maxIn");
    });

    test("typed links check both ends after wiring and exclude incomplete or incompatible links from minima", () => {
        const wall = new GraphClass(), temperature = new GraphClass();
        const inner = new GraphLink(wall, temperature);
        inner.minOut = 1;
        const w = instance(wall), t = instance(temperature);
        const link = new GraphOLink(t, w, inner);
        expect(checkInstance(link)).toHaveLength(2);
        link.oini = w;
        link.ofin = null;
        expect(checkInstance(link).join()).toContain("ofin");
        expect(checkInstance(w).join()).toContain("minOut");
        link.ofin = new GraphNode();
        expect(checkInstance(link).join()).toContain("ofin");
        expect(checkInstance(w).join()).toContain("minOut");
        link.ofin = t;
        expect(checkInstance(link)).toEqual([]);
        expect(checkInstance(w)).toEqual([]);
        expect(checkInstance(new GraphOLink())).toEqual([]);
        expect(checkInstance(new GraphNode())).toEqual([]);
    });

    test("links as endpoints inherit attributes and self-loops count once in each direction", () => {
        const role = new GraphLink(new GraphClass(), new GraphClass());
        const annotated = new GraphLink(role.ini, role.fin);
        annotated.extends = [role];
        const weight = new GraphAtt(role);
        weight.metadata = { name: "weight" };
        weight.required = true;
        const relation = new GraphLink(role, role);
        relation.minOut = relation.maxOut = relation.minIn = relation.maxIn = 1;
        const link = new GraphOLink(instance(role.ini), instance(role.fin), annotated);
        const loop = new GraphOLink(link, link, relation);
        expect(checkInstance(loop)).toEqual([]);
        expect(checkInstance(link)).toHaveLength(1);
        Object.assign(link, { weight: 0 });
        expect(checkInstance(link)).toEqual([]);
    });

    test("declaration clones share parents but own their lists and keep all constraints out of documents", () => {
        const parent = new GraphClass(), derived = new GraphClass();
        derived.extends = [parent];
        const att = new GraphAtt(derived), link = new GraphLink(derived, parent);
        att.required = false;
        link.minOut = 0;
        link.maxOut = 2;
        link.minIn = 1;
        link.maxIn = 3;
        const copy = derived.clone();
        expect(copy.extends?.[0]).toBe(parent);
        copy.extends?.pop();
        expect(derived.extends).toHaveLength(1);
        expect(att.clone().required).toBe(false);
        expect(link.clone()).toMatchObject({ minOut: 0, maxOut: 2, minIn: 1, maxIn: 3 });
        for (const declaration of [derived, att, link]) expect(declaration.serialize()).toEqual({});
    });
});
