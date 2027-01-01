import type { ICartesian3 } from "./graph.interfaces.js";
import { Nullable } from "../types.js";
import { IGraph, INode, IOlink } from "./graph.interfaces.js";
import { SpatialGraphNode } from "./graph.instances.js";

export class Graph<N extends INode, L extends IOlink> extends SpatialGraphNode implements IGraph<N, L> {
    public nodes: N[];
    public links: L[];
    public inputs: N[];
    public outputs: N[];
    public hiddens: N[];

    public constructor(
        nodes: N[] = [],
        links: L[] = [],
        inputs: Nullable<N[]> = null,
        outputs: Nullable<N[]> = null,
        hiddens: Nullable<N[]> = null,
        onsc: Nullable<L[]> = null,
        opsc: Nullable<L[]> = null,
        position?: ICartesian3
    ) {
        super(onsc, opsc, position);
        this.nodes = nodes;
        this.links = links;
        this.inputs = inputs ?? this.nodes.filter((n) => n.opsc().length === 0);
        this.outputs = outputs ?? this.nodes.filter((n) => n.onsc().length === 0);
        this.hiddens = hiddens ?? this.nodes.filter((n) => !this.inputs.includes(n) && !this.outputs.includes(n));
    }

    public override clone(): this {
        const copy = super.clone();
        cloneTopology(this, copy);
        return copy;
    }
}

/** @internal Clone each owned object once before wiring forward references and cycles. */
export function cloneTopology<N extends INode, L extends IOlink>(source: IGraph<N, L>, copy: IGraph<N, L>): void {
    const copies = new Map<INode, INode>();
    function cloneOnce<T extends INode>(item: T): T {
        const existing = copies.get(item);
        if (existing) return existing as T;
        const cloned: T = item.clone();
        copies.set(item, cloned);
        return cloned;
    }

    copy.nodes = source.nodes.map(cloneOnce);
    copy.links = source.links.map(cloneOnce);
    for (const [i, link] of source.links.entries()) {
        const { oini, ofin } = link;
        copy.links[i].oini = oini === null ? null : copies.get(oini) ?? null;
        copy.links[i].ofin = ofin === null ? null : copies.get(ofin) ?? null;
    }

    // Partition order defines positional ports and can differ from connectivity.
    copy.inputs = source.inputs.map(cloneOnce);
    copy.outputs = source.outputs.map(cloneOnce);
    copy.hiddens = source.hiddens.map(cloneOnce);
}
