import type { Nullable } from "../types.js";
import { GraphItem } from "./graph.graphItem.js";
import { cloneable, type ICartesian3, type INode, type IOlink, type IQuaternion, type ISpatialNode } from "./graph.interfaces.js";
import type { IClass, ILink } from "./graph.schema.interfaces.js";

// GraphNode creates Child links, which themselves inherit GraphNode through GraphOLink.
// Declare them together so module initialization never depends on import order.
/** A node in the graph and its optional Child hierarchy. */
export class GraphNode<B = unknown> extends GraphItem<B> implements INode<B> {
    /** Optional schema definition shared by this instance and its clones. */
    public readonly class?: IClass;

    // Most links never serve as endpoints. Allocate each adjacency list on first use.
    protected _onsc?: IOlink[];
    protected _opsc?: IOlink[];

    /** The incoming Child link defines the parent. A parent can itself have a parent. */
    public get parent(): (INode & { readonly parent?: GraphNode["parent"] }) | undefined {
        return this._opsc?.find(isChildRelation)?.oini ?? undefined;
    }

    /** Convenience over the generic relation: removes any existing incoming
     *  `Child` link, then (re)establishes `v -> this` as a `Child` relation.
     *  `node.parent = x` stays a one-liner, but the TRUTH is the `Child` link. */
    public set parent(v: INode | undefined) {
        if (v === this.parent) {
            return;
        }
        if (v === undefined) {
            // Detach: drop the incoming Child relation(s). opsc(filter) returns a
            // fresh copy, so disposing (which mutates _opsc) while iterating is
            // safe. Disposal unwires both ends.
            for (const link of this.opsc<Child>(isChildRelation)) {
                link.dispose();
            }
        } else {
            // Re-parent: creating the Child link wires it via add(), which
            // enforces the single-parent invariant.
            // eslint-disable-next-line no-new
            new Child(v, this);
        }
    }

    /** This node's children via the generic `Child` relation: the `ofin` of each
     *  outgoing `Child` link on `onsc` (1/N: one parent, N children). */
    public get children(): INode[] {
        const out: INode[] = [];
        for (const link of this.onsc<Child>(isChildRelation)) {
            if (link.ofin) {
                out.push(link.ofin);
            }
        }
        return out;
    }

    public constructor(onsc: Nullable<IOlink[]> = null, opsc: Nullable<IOlink[]> = null, definition?: IClass) {
        super();
        if (definition !== undefined) this.class = definition;
        if (onsc) this._onsc = onsc;
        if (opsc) this._opsc = opsc;
        if (onsc) {
            for (const link of onsc) this.nscAdded(link);
        }
        if (opsc) {
            for (const link of opsc) this.pscAdded(link);
        }
    }

    public override clone(): this {
        const copy = super.clone();
        // @cloneable would recursively copy the definition and include it in serialize().
        if (copy.class !== this.class) Object.assign(copy, { class: this.class });
        return copy;
    }

    public onsc<L extends IOlink>(filter?: (link: IOlink) => boolean): Array<L> {
        if (filter) return (this._onsc?.filter(filter) ?? []) as L[];
        return (this._onsc ??= []) as L[];
    }

    public opsc<L extends IOlink>(filter?: (link: IOlink) => boolean): Array<L> {
        if (filter) return (this._opsc?.filter(filter) ?? []) as L[];
        return (this._opsc ??= []) as L[];
    }

    public add<L extends IOlink>(...links: Array<L>): void {
        if (links.length === 0) {
            return;
        }
        for (const link of links) {
            if (link.oini === this && !this._onsc?.includes(link)) {
                (this._onsc ??= []).push(link);
                this.nscAdded(link);
            }
            if (link.ofin === this && !this._opsc?.includes(link)) {
                const incoming = this._opsc ??= [];
                // A node has at most one incoming Child relation.
                if (isChildRelation(link)) incoming.find(isChildRelation)?.dispose();
                incoming.push(link);
                this.pscAdded(link);
            }
        }
    }

    public remove<L extends IOlink>(...links: Array<L>): void {
        for (const link of links) {
            if (link.oini === this) GraphNode.removeEnd(this, link, "oini");
            if (link.ofin === this) GraphNode.removeEnd(this, link, "ofin");
        }
    }

    /** Moving one end of a loop must leave the opposite slot and its order intact. */
    protected static removeEnd(node: GraphNode, link: IOlink, end: "oini" | "ofin"): void {
        const links = end === "oini" ? node._onsc : node._opsc;
        if (!links) return;
        const i = links.indexOf(link);
        if (i < 0) return;
        links.splice(i, 1);
        if (end === "oini") node.nscRemoved(link);
        else node.pscRemoved(link);
    }

    protected nscAdded<L extends IOlink>(..._links: Array<L>): void {}
    protected nscRemoved<L extends IOlink>(..._links: Array<L>): void {}
    protected pscAdded<L extends IOlink>(..._links: Array<L>): void {}
    protected pscRemoved<L extends IOlink>(..._links: Array<L>): void {}
}

/** A graph node with a local pose. */
export class SpatialGraphNode<B = unknown> extends GraphNode<B> implements ISpatialNode<B> {
    // Keep the public serialization keys and avoid subclass fields such as _position.
    private _positionValue?: ICartesian3;
    private _orientationValue?: IQuaternion;
    private _scaleValue?: ICartesian3;

    public constructor(onsc: Nullable<IOlink[]> = null, opsc: Nullable<IOlink[]> = null, position?: ICartesian3) {
        super(onsc, opsc);
        this.position = position;
    }

    /** Translation in the parent frame. */
    @cloneable
    public get position(): ICartesian3 | undefined { return this._positionValue; }
    public set position(value: ICartesian3 | undefined) {
        this.setField("position", this._positionValue, value, v => { this._positionValue = v; });
    }

    /** Local rotation as a unit quaternion. */
    @cloneable
    public get orientation(): IQuaternion | undefined { return this._orientationValue; }
    public set orientation(value: IQuaternion | undefined) {
        this.setField("orientation", this._orientationValue, value, v => { this._orientationValue = v; });
    }

    /** Local scale along each axis. */
    @cloneable
    public get scale(): ICartesian3 | undefined { return this._scaleValue; }
    public set scale(value: ICartesian3 | undefined) {
        this.setField("scale", this._scaleValue, value, v => { this._scaleValue = v; });
    }
}

/** A directed instance link can itself be the endpoint of other links. */
export class GraphOLink<B = unknown> extends GraphNode<B> implements IOlink<B> {
    /** The link declaration, stored in the inherited class field. */
    public declare readonly class?: ILink;

    private _oini: Nullable<INode> = null;
    public _ofin: Nullable<INode> = null;

    public constructor(oini?: INode, ofin?: INode, definition?: ILink) {
        super(null, null, definition);
        this.oini = oini ?? null;
        this.ofin = ofin ?? null;
    }

    public get oini(): Nullable<INode> {
        return this._oini;
    }

    public set oini(n: Nullable<INode>) {
        this._moveEnd("oini", n);
    }

    public get ofin(): Nullable<INode> {
        return this._ofin;
    }

    public set ofin(n: Nullable<INode>) {
        this._moveEnd("ofin", n);
    }

    private _moveEnd(end: "oini" | "ofin", node: Nullable<INode>): void {
        const previous = this[end];
        if (previous === node) return;
        const loop = previous !== null && this._oini === this._ofin;
        if (loop && previous instanceof GraphNode) GraphOLink.removeEnd(previous, this, end);
        else previous?.remove(this);
        if (end === "oini") this._oini = node;
        else this._ofin = node;
        // Other INode implementations only expose removal of the entire link.
        if (loop && !(previous instanceof GraphNode)) previous.add(this);
        node?.add(this);
    }

    /** Detach this link and open the ends of other links that point to it. */
    public override dispose(): void {
        this.oini = null;
        this.ofin = null;
        // Moving an end mutates its adjacency list. Neighbors keep their other end.
        if (this._onsc?.length) {
            for (const link of this._onsc.slice()) {
                if (link.oini === this) link.oini = null;
            }
        }
        if (this._opsc?.length) {
            for (const link of this._opsc.slice()) {
                if (link.ofin === this) link.ofin = null;
            }
        }
        super.dispose();
    }
}

/**
 * Ontology ids of the structural relations, and the predicates that recognise
 * them.
 *
 * These exist because `instanceof` is not safe here. A page can hold more than
 * one copy of this module: the node editor bundles core inline, while the
 * plugins externalise it to a global, so a link built on one side is an
 * instance of a class the other side has never seen. The endpoints are right,
 * the ontology id is right, and `instanceof` is false.
 *
 * That failure is silent, which is what makes it expensive. A fault link built
 * by the editor was attached to the correct nodes, carried `type === "applyTo"`,
 * and was skipped by the model's filter, so the montage ran with every fault
 * inert and no error anywhere: a motor turning at its no-load speed looks
 * perfectly healthy.
 *
 * The `type` field is already the ontology id and is set by every constructor,
 * so testing it is both the cheaper check and the correct one. Copies of the
 * class are irrelevant; agreement on the vocabulary is what matters.
 */
export const CHILD_LINK_TYPE = "child";
export const APPLY_TO_LINK_TYPE = "applyTo";

/** True for a parent/child structural relation, whichever copy of core built it. */
export function isChildRelation(link: IOlink | null | undefined): boolean {
    return !!link && link.type === CHILD_LINK_TYPE;
}

/** True for a fault-application relation, whichever copy of core built it. */
export function isApplyToRelation(link: IOlink | null | undefined): boolean {
    return !!link && link.type === APPLY_TO_LINK_TYPE;
}

/**
 * `Child` relation: a STRUCTURAL link (not a dataflow channel) expressing the
 * generic 1/N parent -> child hierarchy. Directed parent (`oini`) -> child
 * (`ofin`), so the SAME link surfaces both directions through the node
 * adjacency: a node's `onsc` filtered to `Child` gives its children (N), its
 * `opsc` filtered to `Child` gives its parent (1).
 *
 * It carries no port / payload; its `type` is the ontology id "child"
 * (`isBindingRelation: false`, so it never renders as a config cable and is
 * skipped by the per-slot routing cache). `GraphNode.parent` is derived
 * from the incoming `Child` link. A transform tree, computed
 * outside this package, is one consumer of this generic graph relation.
 * Idiomatic alongside the typed link subclasses already in the codebase
 * (CnnSynapse / RnnSynapse / VitSynapse all extend GraphOLink).
 */
export class Child<B = unknown> extends GraphOLink<B> {
    public constructor(parent?: INode, child?: INode) {
        // The identity is set BEFORE the endpoints are wired, and the order is
        // load-bearing. Attaching an endpoint calls `node.add(link)`, which
        // enforces the single-parent rule only for links it recognizes
        // as a Child by their type.
        super();
        this.type = CHILD_LINK_TYPE;
        // oini = parent, ofin = child; each setter registers the link on the
        // node's onsc / opsc.
        this.oini = parent ?? null;
        this.ofin = child ?? null;
    }
}

/**
 * `ApplyTo` relation: a STRUCTURAL link (not a dataflow channel) by which a
 * FAULT (or any operator node, `oini`) APPLIES its physics to a TARGET model
 * (`ofin`). Directed source -> target; the target surfaces its incoming
 * `ApplyTo` links via `opsc` filtered to `ApplyTo`, then drives them with
 * `link.oini.applyTo(this, ctx)` (the fault reads the target model's
 * PROPERTIES directly, e.g. `motor.rotorMass` / `motor.airGap`, and accumulates
 * its effect). Properties are read from the model, NOT published as ports; a
 * port is a runtime DATA relation, an `ApplyTo` is a MODEL-consumption relation.
 *
 * Carries no payload; `type` is the ontology id "applyTo" (`isBindingRelation:
 * false`, structural). Idiomatic alongside the other typed link subclasses
 * (Child, CnnSynapse, ...). The fault keeps its own tuning editables (severity,
 * defect counts, ...); the target validates acceptance (`acceptFault`).
 */
export class ApplyTo<B = unknown> extends GraphOLink<B> {
    public constructor(fault?: INode, target?: INode) {
        // Identity before attachment, for the same reason as `Child`: anything
        // that inspects a link while it is being wired can only go by `type`.
        super();
        this.type = "applyTo";
        // oini = fault (source), ofin = target model.
        this.oini = fault ?? null;
        this.ofin = target ?? null;
    }
}
