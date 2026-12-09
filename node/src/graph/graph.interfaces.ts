import "reflect-metadata";
import { isCartesian3 } from "@spacexr/geometry/cartesian3";
import type { ICartesian3, IQuaternion } from "@spacexr/geometry";
import { IDisposable, Nullable } from "../types.js";

export type { IDisposable };

export const CloneMetadataKey = Symbol.for("spikypanda.cloneable");

/// <summary>
/// Marks a property as cloneable for automatic deep copying
/// </summary>
export function cloneable(target: object, propertyKey: string | symbol): void {
    const proto = target.constructor.prototype;
    const existingProps: string[] = Reflect.getMetadata(CloneMetadataKey, proto) || [];
    Reflect.defineMetadata(CloneMetadataKey, [...existingProps, propertyKey], proto);
}

/// <summary>
/// Interface for cloneable objects
/// </summary>
export interface ICloneable<T = any> {
    clone(): T;
}

/// <summary>
/// Type guard to check if an object implements ICloneable
/// </summary>
export function IsCloneable<T>(obj: unknown): obj is ICloneable<T> {
    if (typeof obj !== "object" || obj === null) {
        return false;
    }
    const candidate = obj as Partial<ICloneable<T>>;
    return typeof candidate.clone === "function";
}

export interface ITaggable {
    withTag(tag: string): ITaggable;
    tag?: string | undefined;
}

export interface IIDentifiable {
    id?: any | undefined;
}

/** Text for an MCP client: what the graph is and how to use it. */
export interface IMcpGrammar {
    /** What the graph does, for a client choosing among graphs. */
    description?: string;
    /** How to drive the graph, for a client that has chosen it. */
    instructions?: string;
}

export interface IMetadata {
    /** Stable identifier: no spaces, never translated. */
    name?: string;
    /** Human-readable label. */
    displayName?: string;
    /** Human-readable summary. */
    description?: string;
    /**
     * The grammar in the document's language. Enough in most cases: a
     * document with a single language needs nothing else.
     */
    grammar?: IMcpGrammar;
    /**
     * Optional translations, by locale code ("fr", "fr-CA").
     *
     * Lookup for a locale: the exact code, then its language without the
     * region ("fr-CA" falls back to "fr"), then `grammar`.
     *
     * A translation replaces `grammar` as a whole; fields are never merged.
     * A translation that gives only `description` has no `instructions`:
     * they are not taken from `grammar`, so a client never gets a grammar
     * written half in one language and half in another.
     */
    grammars?: Record<string, IMcpGrammar>;
    /** Free additions, under prefixed keys. */
    extensions?: Record<string, unknown>;
}

export interface IHasMetadata {
    metadata?: IMetadata;
}

export function hasMetadata(obj: unknown): obj is IHasMetadata & { metadata: IMetadata } {
    if (typeof obj !== "object" || obj === null) {
        return false;
    }

    const candidate = obj as Partial<IHasMetadata>;

    return typeof candidate.metadata === "object"
        && candidate.metadata !== null;
}

/**
 * Ontology type tag on a graph item. A CONTROLLED semantic / ontology
 * category drawn from the core `ONTOLOGY` registry (see graph.ontology.ts),
 * distinct from the free-form `tag`:
 *   - on an `IOlink` it names the RELATION kind (e.g. a binding relation:
 *     "scene" / "solver" / "atmosphere" / ... ; later "child" / "part");
 *   - on a node it names its ontological category.
 * Optional: `undefined` = untyped (the default; a plain data link or an
 * uncategorised node carries nothing). Editor-independent (lives in core),
 * and serialized by `GraphItem.serialize()` so it round-trips without the
 * node-editor's port-type inference.
 */
export interface ITyped {
    type?: string | undefined;
}

export interface IHasBag<T = unknown> {
    /**
     * Runtime-only container for execution context.
     * Can be safely overwritten between runs.
     */
    bag?: T | undefined;
}

/**
 * Toggleable runtime state. When enabled is false, the consumer (e.g.
 * the sim scheduler) treats the bearer as inert: skipped during
 * execution, ignored for dependency calculations. The bearer remains in
 * place so topology and identity are preserved.
 */
export interface IEnabled {
    enabled: boolean;
    /**
     * Opt-out flag for nodes whose `enabled` field is structurally
     * present (inherited from a base class) but semantically meaningless
     * to expose as a user-facing toggle. When `false`, editors omit the
     * enable checkbox / control row entry for this node. Absent or true
     * = the enable toggle is shown as usual. Lifecycle source nodes
     * (StartNode, StopNode) set this to false.
     */
    readonly supportsEnabling?: boolean | undefined;
}

/**
 * Type guard for IEnabled.
 */
export function isEnabled(obj: unknown): obj is IEnabled {
    if (typeof obj !== "object" || obj === null) {
        return false;
    }
    const candidate = obj as Partial<IEnabled>;
    return typeof candidate.enabled === "boolean";
}

/**
 * Returns true when the target wants the enable toggle exposed. The
 * default is true (absent or undefined `supportsEnabling` means yes);
 * explicit `false` is the opt-out for always-on nodes.
 */
export function supportsEnabling(target: object): boolean {
    return (target as Partial<IEnabled>).supportsEnabling !== false;
}

export interface IGraphItem<B = unknown> extends IDisposable, ICloneable, ITaggable, IIDentifiable, IHasBag<B>, ITyped, IHasMetadata {}

/**
 * `ICartesian3`, `IQuaternion` and the guard are those of `@spacexr/geometry`,
 * re-exported so that a consumer of the graph needs no second import to type
 * a pose. This package does no arithmetic on a pose: it stores it.
 */
export type { ICartesian3, IQuaternion };
export { isCartesian3 };

/**
 * The place of a graph item in space: one optional position. `undefined` =
 * the item has no place in space, which is the case of most nodes.
 */
export interface IHasPosition {
    position?: ICartesian3 | undefined;
}

/**
 * The optional local pose of a graph item, as plain data: position,
 * orientation and scale, each one optional. It is the `IPose` of
 * `@spacexr/geometry`, so a node goes to its `pose` functions as it is.
 *
 * Matrices and the transform tree are NOT here. A geometry layer reads the
 * three fields (and the `Child` relation, for a hierarchy) and computes them
 * outside the graph; `IFrameVersions` tells it when to compute them again.
 */
export interface IHasPose extends IHasPosition {
    /** Local rotation, a unit quaternion. `undefined` = no rotation. */
    orientation?: IQuaternion | undefined;
    /** Local scale along each axis. `undefined` = unit scale. */
    scale?: ICartesian3 | undefined;
}

/**
 * The extension point for whatever derives state from a pose (a matrix
 * cache, a spatial index, a renderer): two counters, compared with the value
 * remembered at the last computation. Nothing is called back and nothing is
 * allocated.
 */
export interface IFrameVersions {
    /**
     * Grows each time the item's OWN pose changes: `position`, `orientation`
     * or `scale` reassigned, deserialized, or `touchPose()` called. What is
     * computed from the local pose alone is stale when this value moved.
     */
    readonly poseVersion: number;
    /**
     * Grows each time the item's frame in the world may have changed: its own
     * pose, its parent relation, or the frame of any ancestor. What is
     * computed along the parent chain is stale when this value moved.
     */
    readonly frameVersion: number;
    /**
     * Declares a change the item cannot see: a position, an orientation or a
     * scale mutated in place. Bumps both counters, and `frameVersion` on
     * every descendant.
     */
    touchPose(): void;
}

/**
 * Type guard for IFrameVersions.
 */
export function hasFrameVersions(obj: unknown): obj is IFrameVersions {
    if (typeof obj !== "object" || obj === null) {
        return false;
    }
    const candidate = obj as Partial<IFrameVersions>;
    return typeof candidate.poseVersion === "number" && typeof candidate.frameVersion === "number" && typeof candidate.touchPose === "function";
}

/**
 * Type guard for IHasPosition: true when a position is actually set.
 */
export function hasPosition(obj: unknown): obj is IHasPosition & { position: ICartesian3 } {
    return typeof obj === "object" && obj !== null && isCartesian3((obj as IHasPosition).position);
}

/**
 * A graph node. Extends `IHasPose`: every field of the pose is optional, so
 * a non-spatial node carries nothing.
 */
export interface INode<B = unknown> extends IGraphItem<B>, IHasPose {
    onsc<L extends IOlink>(filter?: (link: IOlink) => boolean): Array<L>;
    opsc<L extends IOlink>(filter?: (link: IOlink) => boolean): Array<L>;
    add<L extends IOlink>(...links: Array<L>): void;
    remove<L extends IOlink>(...links: Array<L>): void;
}

// we define the INodeSet and ILinkSet interfaces to be able to use them to group nodes and links
// this is particularly useful when we want to perform operations on a group such Layers in Neural Networks
// or attach specific properties to a group of nodes or links.
export interface INodeSet<N extends INode> extends Array<N> {}

export interface IOlink<B = unknown> extends IGraphItem<B> {
    oini: Nullable<INode>;
    ofin: Nullable<INode>;
}

export interface ILinkSet<L extends IOlink> extends Array<L> {}

export interface IGraph<N extends INode, L extends IOlink> extends INode {
    nodes: INodeSet<N>;
    links: ILinkSet<L>;
    inputs: INodeSet<N>;
    outputs: INodeSet<N>;
    hiddens: INodeSet<N>;
}

/**
 * Type guard for INode
 */
export function isNode<N extends INode>(obj: unknown): obj is N {
    if (typeof obj !== "object" || obj === null) {
        return false;
    }
    const candidate = obj as Partial<INode>;
    return (candidate.position === undefined || isCartesian3(candidate.position)) && typeof candidate.onsc === "function" && typeof candidate.opsc === "function";
}

/**
 * Type guard for IOlink
 */
export function isOlink<L extends IOlink>(obj: unknown): obj is L {
    if (typeof obj !== "object" || obj === null) {
        return false;
    }
    const candidate = obj as Partial<IOlink>;
    return isNode(candidate.oini) && isNode(candidate.ofin);
}

/**
 * Type guard for IGraph
 */
export function isGraph<N extends INode, L extends IOlink>(obj: unknown): obj is IGraph<N, L> {
    if (!isNode<N>(obj)) {
        return false;
    }
    const candidate = obj as N & Partial<IGraph<N, L>>;
    return (
        Array.isArray(candidate.nodes) &&
        Array.isArray(candidate.links) &&
        Array.isArray(candidate.inputs) &&
        Array.isArray(candidate.outputs) &&
        candidate.nodes.every(isNode) &&
        candidate.links.every(isOlink) &&
        candidate.inputs.every(isNode) &&
        candidate.outputs.every(isNode)
    );
}
