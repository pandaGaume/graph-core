import type { INode } from "./graph.interfaces.js";

export interface IClass extends INode {
    /** Direct base classes. Local declarations stay on their original class. */
    extends?: Array<IClass>;

    atts<A extends IAtt>(filter?: (att: IAtt) => boolean): Array<A>;
    nsc<L extends ILink>(filter?: (link: ILink) => boolean): Array<L>;
    psc<L extends ILink>(filter?: (link: ILink) => boolean): Array<L>;
}

/**
 * A specialized link keeps or narrows each endpoint of every link base.
 * Each bound counts instances of this declaration and all its specializations.
 */
export interface ILink extends IClass {
    ini: IClass;
    fin: IClass;

    /** Minimum outgoing links per source instance. Defaults to zero. */
    minOut?: number;
    /** Maximum outgoing links per source instance. Unbounded when omitted. */
    maxOut?: number;
    /** Minimum incoming links per target instance. Defaults to zero. */
    minIn?: number;
    /** Maximum incoming links per target instance. Unbounded when omitted. */
    maxIn?: number;
}

export interface IAtt extends IClass {
    owner: IClass;
    /** Declaring owner and attribute metadata names as `owner:name`, undefined if either is missing or blank. */
    readonly qualifiedName?: string;
    /** Require a non-null value at the generated key or, by default, metadata.name. */
    required?: boolean;
}
