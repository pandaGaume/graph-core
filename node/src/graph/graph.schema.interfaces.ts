import type { INode } from "./graph.interfaces.js";

export interface IClass extends INode {
    /** Direct base classes. Local declarations stay on their original class. */
    extends?: Array<IClass>;

    atts<A extends IAtt>(filter?: (att: IAtt) => boolean): Array<A>;
    nsc<L extends ILink>(filter?: (link: ILink) => boolean): Array<L>;
    psc<L extends ILink>(filter?: (link: ILink) => boolean): Array<L>;
}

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
    /** Require a non-null native value at metadata.name. Defaults to false. */
    required?: boolean;
}
