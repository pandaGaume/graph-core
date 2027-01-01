import {
    GraphAtt, GraphClass, GraphLink, GraphNode, GraphOLink, checkInstance, checkSchema, isA,
    type IAtt, type IClass, type ILink,
} from "../../src/index";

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

    describe.each(["CLASS", "LINK"])("attribute names on a %s", kind => {
        function hierarchy() {
            const source = new GraphClass(), target = new GraphClass();
            const declare = () => kind === "LINK" ? new GraphLink(source, target) : new GraphClass();
            const create = (type: GraphClass) => type instanceof GraphLink
                ? new GraphOLink(instance(source), instance(target), type)
                : instance(type);
            return { source, target, declare, create };
        }

        test("inherited homonyms need distinct qualified names in either base order", () => {
            const { source, target, declare } = hierarchy();
            const factor = declare(), audit = declare(), specialized = declare(), combined = declare();
            factor.metadata = { name: "factor" };
            audit.metadata = { name: "audit" };
            combined.metadata = { name: "combined" };
            const index = new GraphAtt(factor), other = new GraphAtt(audit);
            index.id = "factor.index";
            other.id = "audit.index";
            index.metadata = { name: "index" };
            other.metadata = { name: "index" };
            specialized.extends = [factor];
            // Sharing endpoints does not merge the attributes of unrelated links.
            expect(checkSchema(source)).toEqual([]);
            combined.extends = [specialized, audit];
            expect(checkSchema(combined)).toEqual([]);
            combined.extends.reverse();
            expect(checkSchema(combined)).toEqual([]);
            expect(index.qualifiedName).toBe("factor:index");
            expect(other.qualifiedName).toBe("audit:index");
            expect(index.metadata.name).toBe("index");
            expect(other.metadata.name).toBe("index");

            audit.metadata.name = "factor";
            const issues = checkSchema(combined);
            expect(issues).toHaveLength(1);
            expect(issues[0]).toContain("combined");
            expect(issues[0]).toContain("factor:index");
            combined.extends.reverse();
            expect(checkSchema(combined)).toEqual(issues);
            if (kind === "LINK") {
                expect(checkSchema(source)).toEqual(issues);
                expect(checkSchema(target)).toEqual(issues);
            }
            audit.metadata = undefined;
            audit.id = "audit";
            expect(checkSchema(combined)).toHaveLength(1);
            audit.metadata = { name: "audit" };
            expect(checkSchema(combined)).toEqual([]);
        });

        test("the compiler's key map checks homonyms individually, also on the original base", () => {
            const { declare, create } = hierarchy();
            const factor = declare(), audit = declare(), child = declare();
            factor.metadata = { name: "factor" };
            audit.metadata = { name: "audit" };
            child.extends = [factor, audit];
            const index = new GraphAtt(factor), other = new GraphAtt(audit);
            index.metadata = other.metadata = { name: "index" };
            index.required = other.required = true;
            const keys = new Map([[index, index.qualifiedName!], [other, other.qualifiedName!]]);
            const item = Object.assign(create(child), { index: 0, "factor:index": 0 });
            expect(checkInstance(item, keys)).toEqual(["audit:index is required"]);
            Object.assign(item, { "audit:index": 1 });
            expect(checkInstance(item, keys)).toEqual([]);
            expect(checkInstance(Object.assign(create(factor), { "factor:index": 0 }), keys)).toEqual([]);
            expect(checkInstance(Object.assign(create(factor), { index: 0 }))).toEqual([]);
        });

        test("different local names remain literal native keys", () => {
            const { declare, create } = hierarchy();
            const factor = declare(), audit = declare(), combined = declare();
            combined.extends = [factor, audit];
            const index = new GraphAtt(factor), other = new GraphAtt(audit);
            index.metadata = { name: "factor.index" };
            other.metadata = { name: "audit.index" };
            index.required = other.required = true;
            expect(checkSchema(combined)).toEqual([]);
            const item = create(combined);
            Object.assign(item, { "factor.index": 0 });
            expect(checkInstance(item)).toEqual(["audit.index is required"]);
            Object.assign(item, { "audit.index": 1 });
            expect(checkInstance(item)).toEqual([]);
        });

        test("a shared attribute reached through both sides of a diamond is inherited once", () => {
            const { declare, create } = hierarchy();
            const base = declare(), factor = declare(), audit = declare(), combined = declare();
            const index = new GraphAtt(base);
            base.metadata = { name: "Indexed" };
            index.metadata = { name: "index" };
            index.required = true;
            factor.extends = [base];
            audit.extends = [base];
            combined.extends = [factor, audit];
            expect(checkSchema(combined)).toEqual([]);
            expect(index.qualifiedName).toBe("Indexed:index");
            expect(checkInstance(create(combined))).toEqual(["index is required"]);
            expect(combined.atts()).toEqual([]);
            expect(base.atts()).toEqual([index]);
        });

        test("a local homonym needs a distinct declaring name and cannot duplicate another local field", () => {
            const { declare } = hierarchy();
            const base = declare(), child = declare();
            child.extends = [base];
            new GraphAtt(base).metadata = { name: "index" };
            const local = new GraphAtt(child);
            local.metadata = { name: "index" };
            expect(checkSchema(child)).toHaveLength(1);
            base.metadata = { name: "base" };
            child.metadata = { name: "child" };
            expect(checkSchema(child)).toEqual([]);
            new GraphAtt(child).metadata = { name: "index" };
            expect(checkSchema(child)).toHaveLength(1);
        });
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

    test("a specialized link can narrow each endpoint and must satisfy every link base", () => {
        const source = new GraphClass(), target = new GraphClass();
        const specific = new GraphClass(), narrow = new GraphClass();
        specific.extends = [source];
        narrow.extends = [target];
        const general = new GraphLink(source, target);
        const restricted = new GraphLink(specific, narrow);
        restricted.metadata = { name: "Restricted" };
        const child = new GraphLink(specific, narrow);
        child.metadata = { name: "Child" };
        child.extends = [general, restricted];
        expect(checkSchema(child)).toEqual([]);
        child.ini = source;
        expect(checkSchema(child).join()).toMatch(/Child\.ini.*Restricted/);
        child.ini = specific;
        child.fin = target;
        expect(checkSchema(specific).join()).toMatch(/Child\.fin.*Restricted/);
        child.fin = narrow;
        expect(checkSchema(child)).toEqual([]);

        const reversed = new GraphLink(target, source);
        reversed.extends = [general];
        expect(checkSchema(reversed)).toHaveLength(2);
    });

    test("a specialized link counts towards both parent bounds while its own bounds remain local", () => {
        const source = new GraphClass(), target = new GraphClass();
        const parent = new GraphLink(source, target), child = new GraphLink(source, target);
        parent.metadata = { name: "Parent" };
        child.metadata = { name: "Child" };
        child.extends = [parent];
        parent.minOut = parent.maxOut = parent.minIn = parent.maxIn = 1;
        child.minOut = child.minIn = 1;
        const a = instance(source), b = instance(target);
        const first = new GraphOLink(a, b, child);
        expect(checkInstance(a)).toEqual([]);
        expect(checkInstance(b)).toEqual([]);
        new GraphOLink(a, b, parent);
        expect(checkInstance(a)).toEqual(["Parent.maxOut is 1, found 2"]);
        expect(checkInstance(b)).toEqual(["Parent.maxIn is 1, found 2"]);
        first.dispose();
        expect(checkInstance(a)).toEqual(["Child.minOut is 1, found 0"]);
        expect(checkInstance(b)).toEqual(["Child.minIn is 1, found 0"]);
    });

    test("a child link with an open or overly general end cannot satisfy a parent minimum", () => {
        const source = new GraphClass(), target = new GraphClass(), narrow = new GraphClass();
        narrow.extends = [target];
        const parent = new GraphLink(source, target), child = new GraphLink(source, narrow);
        child.extends = [parent];
        parent.minOut = parent.minIn = 1;
        const a = instance(source), b = instance(target);
        const link = new GraphOLink(a, b, child);
        expect(checkInstance(a).join()).toContain("minOut");
        expect(checkInstance(b).join()).toContain("minIn");
        link.ofin = null;
        expect(checkInstance(a).join()).toContain("minOut");
        link.ofin = instance(narrow);
        expect(checkInstance(a)).toEqual([]);
        expect(checkInstance(link.ofin)).toEqual([]);
        expect(checkInstance(b).join()).toContain("minIn");
    });

    test("unrelated link declarations with the same endpoints have independent counts", () => {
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

    test("a diamond counts a self-loop once per ancestor and direction, including link endpoints", () => {
        const role = new GraphLink(new GraphClass(), new GraphClass());
        const annotated = new GraphLink(role.ini, role.fin);
        annotated.extends = [role];
        const relation = new GraphLink(role, role);
        relation.minOut = relation.maxOut = relation.minIn = relation.maxIn = 1;
        const left = new GraphLink(annotated, role), right = new GraphLink(role, annotated);
        left.extends = [relation];
        right.extends = [relation];
        left.minOut = right.minIn = 1;
        const diamond = new GraphLink(annotated, annotated);
        diamond.extends = [left, right];
        expect(checkSchema(diamond)).toEqual([]);
        const link = new GraphOLink(instance(role.ini), instance(role.fin), annotated);
        new GraphOLink(link, link, diamond);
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
