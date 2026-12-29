import {
    GraphAtt, GraphClass, GraphLink, GraphNode, GraphOLink, isNode, isOlink,
    type IAtt, type IClass, type ILink,
} from "../../src/index";

describe("schema declarations", () => {
    test("links and attributes are classes with their own declarations and instance relations", () => {
        const source: IClass = new GraphClass();
        const target = new GraphClass();
        const first: ILink = new GraphLink(source, target);
        const second = new GraphLink(source, target);
        const weight: IAtt = new GraphAtt(first);
        const between = new GraphLink(first, second);
        const toAttribute = new GraphLink(source, weight);
        const instance = new GraphOLink(first, weight);

        for (const definition of [source, first, weight]) {
            expect(definition).toBeInstanceOf(GraphNode);
            expect(isNode(definition)).toBe(true);
            expect(isOlink(definition)).toBe(false);
        }
        expect(first.atts()[0]).toBe(weight);
        expect(weight.owner).toBe(first);
        expect(first.nsc()[0]).toBe(between);
        expect(second.psc()[0]).toBe(between);
        expect(weight.psc()[0]).toBe(toAttribute);
        expect(source.nsc(link => link.fin === weight)[0]).toBe(toAttribute);
        expect(first.onsc()[0]).toBe(instance);
        expect(weight.opsc()[0]).toBe(instance);
        expect(first.nsc()).toHaveLength(1);
        expect(weight.psc()).toHaveLength(1);
    });

    test("qualifiedName follows the declaring owner and local name without being stored", () => {
        const owner = new GraphClass(), link = new GraphLink(owner, new GraphClass());
        const att = new GraphAtt(owner);
        owner.id = "ownerId";
        att.id = "attId";
        att.metadata = { name: "index" };
        expect(att.qualifiedName).toBeUndefined();
        owner.metadata = { name: " " };
        expect(att.qualifiedName).toBeUndefined();
        owner.metadata.name = "system";
        expect(att.qualifiedName).toBe("system:index");
        link.metadata = { name: "quantum.factor" };
        att.owner = link;
        expect(att.qualifiedName).toBe("quantum.factor:index");
        expect(Reflect.set(att, "qualifiedName", "other:index")).toBe(false);
        const copy = att.clone();
        expect(copy.qualifiedName).toBe("quantum.factor:index");
        att.metadata.name = "position";
        expect(att.qualifiedName).toBe("quantum.factor:position");
        expect(copy.qualifiedName).toBe("quantum.factor:index");
        expect(att.serialize()).toEqual({ metadata: { name: "position" } });
        att.metadata = { name: " " };
        expect(att.qualifiedName).toBeUndefined();
        att.metadata = undefined;
        expect(att.qualifiedName).toBeUndefined();
    });

    test("moving an attribute updates both live lists before notification", () => {
        const a = new GraphClass();
        const b = new GraphClass();
        const from = a.atts();
        const to = b.atts();
        const att = new GraphAtt(a);
        const sibling = new GraphAtt(a);
        const changes: string[] = [];
        att.onPropertyChanged.add(event => {
            changes.push(String(event.propertyName));
            expect(from).toHaveLength(1);
            expect(from[0]).toBe(sibling);
            expect(to[0]).toBe(att);
            expect(att.owner).toBe(b);
        });

        a.atts(item => item === att).pop();
        expect(from).toHaveLength(2);
        att.owner = a;
        att.owner = b;
        att.owner = b;
        expect(changes).toEqual(["owner"]);
        expect(to).toHaveLength(1);
        att.dispose();
        att.dispose();
        expect(to).toHaveLength(0);
        expect(from[0]).toBe(sibling);
    });

    test("moving either end of a loop preserves the parallel declaration", () => {
        const a = new GraphClass();
        const b = new GraphClass();
        const outgoing = a.nsc();
        const incoming = a.psc();
        const link = new GraphLink(a, a);
        const parallel = new GraphLink(a, a);
        link.ini = a;
        link.fin = a;
        expect(outgoing[0]).toBe(link);
        expect(incoming[0]).toBe(link);
        link.ini = b;
        expect(outgoing).toHaveLength(1);
        expect(outgoing[0]).toBe(parallel);
        expect(incoming[0]).toBe(link);
        expect(b.nsc()[0]).toBe(link);
        link.fin = b;
        expect(incoming).toHaveLength(1);
        expect(incoming[0]).toBe(parallel);
        expect(b.psc()[0]).toBe(link);
        link.dispose();
        link.dispose();
        expect(b.nsc()).toHaveLength(0);
        expect(b.psc()).toHaveLength(0);
    });

    test("individual copies keep references without registering on the originals", () => {
        const a = new GraphClass();
        const b = new GraphClass();
        const link = new GraphLink(a, b);
        const att = new GraphAtt(link);
        att.metadata = { name: "weight" };
        const copiedLink = link.clone();
        const copiedAtt = att.clone();

        expect(copiedLink.ini).toBe(a);
        expect(copiedLink.fin).toBe(b);
        expect(copiedAtt.owner).toBe(link);
        expect(copiedAtt.metadata).not.toBe(att.metadata);
        expect(copiedLink.atts()).toHaveLength(0);
        expect(a.nsc()).toHaveLength(1);
        expect(b.psc()).toHaveLength(1);
        expect(link.atts()).toHaveLength(1);
        expect(JSON.parse(JSON.stringify(copiedAtt.serialize()))).toEqual({ metadata: { name: "weight" } });
        copiedAtt.owner = copiedLink;
        expect(copiedLink.atts()[0]).toBe(copiedAtt);
        expect(link.atts()[0]).toBe(att);
        copiedLink.dispose();
        expect(a.nsc()[0]).toBe(link);
        expect(b.psc()[0]).toBe(link);
    });

    test("cloning a subclass undoes registrations made by its constructor", () => {
        const wall = new GraphClass();
        const temperature = new GraphClass();
        class Inner extends GraphLink {
            constructor() { super(wall, temperature); }
        }
        class Value extends GraphAtt {
            constructor() { super(temperature); }
        }
        const inner = new Inner();
        const value = new Value();
        expect(inner.clone()).toBeInstanceOf(Inner);
        expect(value.clone()).toBeInstanceOf(Value);
        expect(wall.nsc()).toEqual([inner]);
        expect(temperature.psc()).toEqual([inner]);
        expect(temperature.atts()).toEqual([value]);
    });
});
