import type { INode } from "./graph.interfaces.js";

export interface IClass extends INode {
    atts<A extends IAtt>(filter?: (att: IAtt) => boolean): Array<A>;
    nsc<L extends ILink>(filter?: (link: ILink) => boolean): Array<L>;
    psc<L extends ILink>(filter?: (link: ILink) => boolean): Array<L>;
} 

export interface ILink extends IClass {
    ini: IClass;
    fin: IClass;
}

export interface IAtt extends IClass {
    owner: IClass;
}
