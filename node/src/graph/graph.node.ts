import { Nullable } from "../types.js";
import { GraphItem } from "./graph.graphItem.js";
import { Child, isChildRelation } from "./graph.olink.js";
import { cloneable, ICartesian3, IFrameVersions, INode, IOlink, IQuaternion } from "./graph.interfaces.js";

/** Predicate for the `onsc` / `opsc` filter: a structural `Child` relation link
 *  (the generic parent/child hierarchy). Module-level so the closure is shared,
 *  not re-allocated per call.
 *
 *  Tests the ontology id rather than the class, because a page can hold two
 *  copies of this module and `instanceof` then fails on a link that is correct
 *  in every other respect. See `isChildRelation`. */
const isChildLink = (link: IOlink): boolean => isChildRelation(link);

export class GraphNode<B = unknown> extends GraphItem<B> implements INode<B>, IFrameVersions {
    protected _onsc: IOlink[];
    protected _opsc: IOlink[];

    // Backing fields named to avoid colliding with subclass editables that
    // already use `_position` / `_rotation`. `@cloneable` lives on the public
    // getters below so the serialized keys stay "position" / "orientation" /
    // "scale" (save-file compatible).
    private _positionValue?: ICartesian3;
    private _orientationValue?: IQuaternion;
    private _scaleValue?: ICartesian3;

    private _poseVersion = 0;
    private _frameVersion = 0;

    /** Lazy cache of the parent, DERIVED from the incoming `Child` relation
     *  (`opsc` filtered to `Child` -> its `oini`). Three states: `undefined` =
     *  not computed yet; `null` = computed, no parent; an `INode` = the parent.
     *  Invalidated by `add`/`remove` whenever a `Child` link on this node's
     *  `opsc` changes. The parent is a GENERIC graph relation: a transform
     *  tree (computed outside this package) is one consumer of it. */
    private _parentCache?: Nullable<INode>;

    /** The node's optional position (see `IHasPosition`). Plain data: this
     *  package composes no matrix and keeps no transform cache. Reassigning it
     *  fires `onPropertyChanged("position")`, which is the hook for anything
     *  that derives state from it; mutating the vector IN PLACE fires nothing. */
    @cloneable
    public get position(): ICartesian3 | undefined {
        return this._positionValue;
    }

    public set position(v: ICartesian3 | undefined) {
        this.setField("position", this._positionValue, v, (n) => {
            this._positionValue = n;
            this._poseChanged();
        });
    }

    /**
     * Local rotation, a unit quaternion as plain data. `undefined` = no
     * rotation. Stored, cloned and serialized; never read by this package.
     */
    @cloneable
    public get orientation(): IQuaternion | undefined {
        return this._orientationValue;
    }

    public set orientation(v: IQuaternion | undefined) {
        this.setField("orientation", this._orientationValue, v, (n) => {
            this._orientationValue = n;
            this._poseChanged();
        });
    }

    /**
     * Local scale along each axis, as plain data. `undefined` = unit scale.
     * Stored, cloned and serialized; never read by this package.
     */
    @cloneable
    public get scale(): ICartesian3 | undefined {
        return this._scaleValue;
    }

    public set scale(v: ICartesian3 | undefined) {
        this.setField("scale", this._scaleValue, v, (n) => {
            this._scaleValue = n;
            this._poseChanged();
        });
    }

    public get poseVersion(): number {
        return this._poseVersion;
    }

    public get frameVersion(): number {
        return this._frameVersion;
    }

    public touchPose(): void {
        this._poseChanged();
    }

    /**
     * A stored pose is written into the existing position, orientation or
     * scale object when there is one, without going through a setter: the
     * counters are bumped here instead.
     */
    public override deserialize(blob: unknown): void {
        super.deserialize(blob);
        if (blob && typeof blob === "object" && ("position" in blob || "orientation" in blob || "scale" in blob)) {
            this._poseChanged();
        }
    }

    private _poseChanged(): void {
        this._poseVersion++;
        this._frameChanged();
    }

    /**
     * The frame of this node in the world may have changed: its own pose, its
     * parent relation, or an ancestor's frame. Pushed down the `Child`
     * relation, so every descendant learns of it.
     */
    private _frameChanged(): void {
        this._frameVersion++;
        this.onFrameChanged();
        for (const link of this._onsc) {
            if (isChildRelation(link) && link.ofin instanceof GraphNode) {
                link.ofin._frameChanged();
            }
        }
    }

    /**
     * Called after `frameVersion` grew. Does nothing here: a subclass that
     * holds state derived from its frame drops it in an override.
     */
    protected onFrameChanged(): void {}

    /** Parent in the generic `Child` hierarchy: the `oini` of the incoming
     *  `Child` link on this node's `opsc`. Lazily computed + cached; the cache
     *  is invalidated when a `Child` link changes (add/remove). */
    public get parent(): INode | undefined {
        if (this._parentCache === undefined) {
            // 1 parent: the `oini` of the first incoming `Child` link (null = none).
            this._parentCache = this.opsc<Child>(isChildLink)[0]?.oini ?? null;
        }
        return this._parentCache ?? undefined;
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
            // safe; dispose unwires both ends -> remove() clears the cache.
            for (const link of this.opsc<Child>(isChildLink)) {
                link.dispose();
            }
        } else {
            // Re-parent: creating the Child link wires it via add(), which
            // enforces the single-parent invariant (drops the old incoming Child
            // first) and clears the parent cache.
            // eslint-disable-next-line no-new
            new Child(v, this);
        }
    }

    /** Invalidate the derived parent cache when a `Child` relation on this
     *  node changes. */
    private _invalidateParentRelation(): void {
        this._parentCache = undefined;
        this._frameChanged(); // parent frame changed -> this frame + descendants
    }

    /** This node's children via the generic `Child` relation: the `ofin` of each
     *  outgoing `Child` link on `onsc` (1/N: one parent, N children). */
    public get children(): INode[] {
        const out: INode[] = [];
        for (const link of this.onsc<Child>(isChildLink)) {
            if (link.ofin) {
                out.push(link.ofin);
            }
        }
        return out;
    }

    public constructor(onsc: Nullable<IOlink[]> = null, opsc: Nullable<IOlink[]> = null, position?: ICartesian3) {
        super();
        this._onsc = onsc ?? [];
        this._opsc = opsc ?? [];
        this.position = position;
        for (const link of this._onsc) {
            this.nscAdded(link);
        }
        for (const link of this._opsc) {
            this.pscAdded(link);
        }
    }

    public onsc<L extends IOlink>(filter?: (link: IOlink) => boolean): Array<L> {
        return (filter ? this._onsc.filter(filter) : this._onsc) as Array<L>;
    }

    public opsc<L extends IOlink>(filter?: (link: IOlink) => boolean): Array<L> {
        return (filter ? this._opsc.filter(filter) : this._opsc) as Array<L>;
    }

    public add<L extends IOlink>(...links: Array<L>): void {
        if (links.length === 0) {
            return;
        }
        for (const link of links) {
            if (link.oini === this) {
                const a = this._onsc;
                const i = a.indexOf(link);
                if (i >= 0) {
                    continue;
                }
                this._onsc.push(link);
                this.nscAdded(link);
            } else if (link.ofin === this) {
                const a = this._opsc;
                const i = a.indexOf(link);
                if (i >= 0) {
                    continue;
                }
                if (isChildRelation(link)) {
                    // Single-parent invariant: a node has at most ONE incoming
                    // Child link. Drop any existing parent relation before wiring
                    // the new one (dispose unwires it from both ends). The new
                    // link is not in _opsc yet, so the filter sees only the old.
                    const existings = this.opsc<Child>(isChildLink);
                    if (existings.length > 0) {
                        for (const link of existings) {
                            link.dispose();
                        }
                    } else {
                        this._invalidateParentRelation();
                    }
                }
                this._opsc.push(link);
                this.pscAdded(link);
            }
        }
    }

    public remove<L extends IOlink>(...links: Array<L>): void {
        if (links.length === 0) {
            return;
        }
        for (const link of links) {
            if (link.oini === this) {
                const a = this._onsc;
                const i = a.indexOf(link);
                if (i >= 0) {
                    a.splice(i, 1);
                    this.nscRemoved(link);
                }
            } else if (link.ofin === this) {
                const a = this._opsc;
                const i = a.indexOf(link);
                if (i >= 0) {
                    a.splice(i, 1);
                    this.pscRemoved(link);
                    if (isChildRelation(link)) {
                        this._invalidateParentRelation();
                    }
                }
            }
        }
    }

    protected nscAdded<L extends IOlink>(..._links: Array<L>): void {}
    protected nscRemoved<L extends IOlink>(..._links: Array<L>): void {}
    protected pscAdded<L extends IOlink>(..._links: Array<L>): void {}
    protected pscRemoved<L extends IOlink>(..._links: Array<L>): void {}
}
