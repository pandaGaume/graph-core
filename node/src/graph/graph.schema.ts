import { GraphNode } from "./graph.instances.js";
import { isOlink, type INode, type IOlink } from "./graph.interfaces.js";
import type { IAtt, IClass, ILink } from "./graph.schema.interfaces.js";

/** A class is a node with separate collections for its declarations. */
export class GraphClass extends GraphNode implements IClass {
    public extends?: Array<IClass>;
    protected _atts?: IAtt[];
    protected _nsc?: ILink[];
    protected _psc?: ILink[];

    /** Attributes declared by this class. A filter returns a separate array. */
    public atts<A extends IAtt>(filter?: (att: IAtt) => boolean): A[] {
        if (filter) return (this._atts?.filter(filter) ?? []) as A[];
        return (this._atts ??= []) as A[];
    }

    /** Link declarations starting at this class. */
    public nsc<L extends ILink>(filter?: (link: ILink) => boolean): L[] {
        if (filter) return (this._nsc?.filter(filter) ?? []) as L[];
        return (this._nsc ??= []) as L[];
    }

    /** Link declarations ending at this class. */
    public psc<L extends ILink>(filter?: (link: ILink) => boolean): L[] {
        if (filter) return (this._psc?.filter(filter) ?? []) as L[];
        return (this._psc ??= []) as L[];
    }

    /** Share the base definitions while keeping the list independently editable. */
    public override clone(): this {
        const copy = super.clone();
        copy.extends = this.extends?.slice();
        return copy;
    }
}

// Keep live arrays intact. Parallel declarations are distinguished by identity.
function move<T>(item: T, from: T[] | undefined, to?: T[]): void {
    if (from && from !== to) {
        const index = from.indexOf(item);
        if (index >= 0) from.splice(index, 1);
    }
    if (to && !to.includes(item)) to.push(item);
}

/** A directed link declaration. Both endpoints reference the same declaration. */
export class GraphLink extends GraphClass implements ILink {
    public minOut?: number;
    public maxOut?: number;
    public minIn?: number;
    public maxIn?: number;
    private _ini: IClass;
    private _fin: IClass;

    public constructor(ini: IClass, fin: IClass) {
        super();
        this._ini = ini;
        this._fin = fin;
        // GraphItem.clone() constructs an empty copy before restoring the fields.
        if (ini && fin) {
            ini.nsc().push(this);
            fin.psc().push(this);
        }
    }

    /** Source class, which lists this declaration in nsc(). */
    public get ini(): IClass { return this._ini; }
    public set ini(value: IClass) {
        const previous = this._ini;
        move(this, previous.nsc(), value.nsc());
        this._ini = value;
        this.notifyPropertyChanged("ini", previous, value);
    }

    /** Target class, which lists this declaration in psc(). */
    public get fin(): IClass { return this._fin; }
    public set fin(value: IClass) {
        const previous = this._fin;
        move(this, previous.psc(), value.psc());
        this._fin = value;
        this.notifyPropertyChanged("fin", previous, value);
    }

    /** Copy the endpoint references without registering another link on the originals. */
    public override clone(): this {
        const copy = super.clone();
        // A subclass can supply its own endpoints in its no-argument constructor.
        move(copy, copy._ini?.nsc());
        move(copy, copy._fin?.psc());
        copy._ini = this.ini;
        copy._fin = this.fin;
        copy.minOut = this.minOut;
        copy.maxOut = this.maxOut;
        copy.minIn = this.minIn;
        copy.maxIn = this.maxIn;
        return copy;
    }

    public override dispose(): void {
        move(this, this.ini.nsc());
        move(this, this.fin.psc());
        super.dispose();
    }
}

/** An attribute declaration owned by a class. Values live on the instances. */
export class GraphAtt extends GraphClass implements IAtt {
    public required?: boolean;
    private _owner: IClass;

    public constructor(owner: IClass) {
        super();
        this._owner = owner;
        // GraphItem.clone() creates a detached copy without an owner argument.
        owner?.atts().push(this);
    }

    /** The declaring class, which lists this attribute in atts(). */
    public get owner(): IClass { return this._owner; }
    public set owner(value: IClass) {
        const previous = this._owner;
        move(this, previous.atts(), value.atts());
        this._owner = value;
        this.notifyPropertyChanged("owner", previous, value);
    }

    /** Keep the owner reference without adding a declaration to the original class. */
    public override clone(): this {
        const copy = super.clone();
        move(copy, copy._owner?.atts());
        copy._owner = this.owner;
        copy.required = this.required;
        return copy;
    }

    public override dispose(): void {
        move(this, this.owner.atts());
        super.dispose();
    }
}

// Only a return to the current path is a cycle. Two bases may share an ancestor.
function collectBases(root: IClass, seen: Set<IClass>, problems?: string[]): void {
    if (seen.has(root)) return;
    seen.add(root);
    if (!root.extends?.length) return;
    const path = new Set([root]);
    const stack = [{ type: root, next: 0 }];
    while (stack.length) {
        const current = stack[stack.length - 1];
        const base = current.type.extends?.[current.next++];
        if (!base) {
            path.delete(current.type);
            stack.pop();
        } else if (path.has(base)) {
            problems?.push(`${base.metadata?.name ?? "Class"} has an inheritance cycle`);
        } else if (!seen.has(base)) {
            seen.add(base);
            path.add(base);
            stack.push({ type: base, next: 0 });
        }
    }
}

function isLinkDefinition(type: IClass): type is ILink {
    return "ini" in type && "fin" in type;
}

/** True for the same definition or a direct or indirect specialization of it. */
export function isA(actual: IClass, expected: IClass): boolean {
    if (actual === expected) return true;
    if (!actual.extends?.length) return false;
    const types = new Set<IClass>();
    collectBases(actual, types);
    return types.has(expected);
}

/** Check inheritance and the constraints of a definition and its declarations. */
export function checkSchema(definition: IClass): string[] {
    const problems: string[] = [];
    const types = new Set<IClass>();
    collectBases(definition, types, problems);
    // The set grows as declarations are discovered. A link may declare links itself.
    for (const type of types) {
        for (const att of type.atts()) collectBases(att, types, problems);
        for (const link of type.nsc()) collectBases(link, types, problems);
        for (const link of type.psc()) collectBases(link, types, problems);

        if ("owner" in type && (type as IAtt).required && !type.metadata?.name?.trim()) {
            problems.push("A required attribute needs a metadata.name");
        }
        if (isLinkDefinition(type)) {
            const name = type.metadata?.name ?? "Link";
            for (const [min, max] of [["minOut", "maxOut"], ["minIn", "maxIn"]] as const) {
                const lower = type[min] ?? 0;
                const upper = type[max];
                if (!Number.isInteger(lower) || lower < 0) problems.push(`${name}.${min} must be a nonnegative integer`);
                if (upper === undefined) continue;
                if (!Number.isInteger(upper) || upper < 0) problems.push(`${name}.${max} must be a nonnegative integer`);
                else if (lower > upper) problems.push(`${name}.${min} exceeds ${max}`);
            }
        }
    }
    return problems;
}

/** Check a node or link after wiring, including the ends of its typed incident links. */
export function checkInstance(node: INode): string[] {
    const problems: string[] = [];
    const outgoing = new Map<ILink, number>();
    const incoming = new Map<ILink, number>();
    const links = new Set<IOlink>(node.onsc());
    for (const link of node.opsc()) links.add(link);
    if (node.class && isLinkDefinition(node.class) && isOlink(node)) links.add(node);
    for (const link of links) {
        const role = link.class;
        if (!role) continue;
        const name = role.metadata?.name ?? "Link";
        const source = link.oini?.class;
        const target = link.ofin?.class;
        const from = source && isA(source, role.ini);
        const to = target && isA(target, role.fin);
        if (!from) problems.push(`${name}.oini must be an instance of ${role.ini.metadata?.name ?? "the source class"}`);
        if (!to) problems.push(`${name}.ofin must be an instance of ${role.fin.metadata?.name ?? "the target class"}`);
        if (!from || !to) continue;
        if (link.oini === node) outgoing.set(role, (outgoing.get(role) ?? 0) + 1);
        if (link.ofin === node) incoming.set(role, (incoming.get(role) ?? 0) + 1);
    }

    if (!node.class) return problems;
    const types = new Set<IClass>();
    collectBases(node.class, types, problems);
    for (const type of types) {
        for (const att of type.atts()) {
            if (!att.required) continue;
            const key = att.metadata?.name;
            if (!key?.trim()) {
                problems.push("A required attribute needs a metadata.name");
                continue;
            }
            const value = Reflect.get(node, key);
            if (value == null || (typeof value === "function" && !Object.hasOwn(node, key))) {
                problems.push(`${key} is required`);
            }
        }
        for (const role of type.nsc()) {
            const count = outgoing.get(role) ?? 0;
            const name = role.metadata?.name ?? "Link";
            if (count < (role.minOut ?? 0)) problems.push(`${name}.minOut is ${role.minOut}, found ${count}`);
            if (role.maxOut !== undefined && count > role.maxOut) problems.push(`${name}.maxOut is ${role.maxOut}, found ${count}`);
        }
        for (const role of type.psc()) {
            const count = incoming.get(role) ?? 0;
            const name = role.metadata?.name ?? "Link";
            if (count < (role.minIn ?? 0)) problems.push(`${name}.minIn is ${role.minIn}, found ${count}`);
            if (role.maxIn !== undefined && count > role.maxIn) problems.push(`${name}.maxIn is ${role.maxIn}, found ${count}`);
        }
    }
    return problems;
}
