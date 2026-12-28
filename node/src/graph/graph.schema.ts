import { GraphNode } from "./graph.instances.js";
import type { IAtt, IClass, ILink } from "./graph.schema.interfaces.js";

/** A class is a node with separate collections for its declarations. */
export class GraphClass extends GraphNode implements IClass {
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
        return copy;
    }

    public override dispose(): void {
        move(this, this.owner.atts());
        super.dispose();
    }
}
