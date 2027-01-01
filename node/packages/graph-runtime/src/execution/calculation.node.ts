import { cloneable } from "@cyanmycelium/graph-core";
import { type IDeclaresPorts, type IPortDescriptor, type ISession } from "./execution.interfaces.js";
import { RuntimeNode } from "./execution.node.js";

/** A data channel. The provider may retain the full contract (shape, enum, units) in schema. */
export interface ICalculationPort extends IPortDescriptor {
    readonly slot: string;
    readonly type: string;
    readonly schema?: unknown;
}

/** One operation in a calculation catalogue, with a single logical result. */
export interface ICalculationMethod {
    readonly name: string;
    readonly inputs: readonly ICalculationPort[];
    readonly output: ICalculationPort;
}

/** Invoke a selected operation with only the arguments actually supplied by the graph. */
export type Calculate = (method: ICalculationMethod, args: Readonly<Record<string, unknown>>) => Promise<unknown>;

/**
 * An asynchronous function call. Each declared argument has its own channel.
 * A change of signature invalidates any in-flight result before it can enter the graph.
 */
export abstract class CalculationNode extends RuntimeNode implements IDeclaresPorts {
    public readonly dynamicPorts = true;
    public readonly requiresAsync = true;
    private _functionName: string;
    private _revision = 0;

    protected constructor(
        private readonly _catalog: ReadonlyMap<string, ICalculationMethod>,
        private readonly _invoke: Calculate,
        name: string
    ) {
        super();
        if (!_catalog.has(name)) throw new Error("Unknown calculation function " + name);
        this._functionName = name;
    }

    /** Stable provider identifier persisted by the editor and used for dispatch. */
    @cloneable
    public get functionName(): string {
        return this._functionName;
    }

    public set functionName(name: string) {
        const previous = this.method;
        if (previous.name === name) return;
        const next = this._catalog.get(name);
        if (!next) throw new Error("Unknown calculation function " + name);
        this._functionName = name;
        ++this._revision;
        this.notifyPropertyChanged("ports", previous, next);
        this.notifyPropertyChanged("functionName", previous.name, name);
    }

    public get method(): ICalculationMethod {
        return this._catalog.get(this._functionName)!;
    }

    public get inputPorts(): readonly ICalculationPort[] {
        return this.method.inputs;
    }

    public get outputPorts(): readonly ICalculationPort[] {
        return [this.method.output];
    }

    /** Check the call against the selected signature before consuming any provider resources. */
    public async calculate(args: Readonly<Record<string, unknown>>): Promise<unknown> {
        const method = this.method;
        for (const { slot, optional } of method.inputs) {
            if (!optional && (!Object.hasOwn(args, slot) || args[slot] === undefined)) {
                throw new Error("Missing argument " + slot + " for " + method.name);
            }
        }
        for (const slot of Object.keys(args)) {
            if (!method.inputs.some((port) => port.slot === slot)) throw new Error("Unexpected argument " + slot + " for " + method.name);
        }
        return this._invoke(method, args);
    }

    public override fire(): never {
        throw new Error(this.functionName + " requires session.runAsync()");
    }

    public override async fireAsync(session: ISession, _t: number): Promise<void> {
        const revision = this._revision;
        const args: Record<string, unknown> = Object.create(null);
        for (const { slot } of this.inputPorts) {
            const value = this.consumeLatest(session, slot);
            if (value !== undefined) args[slot] = value;
        }
        const value = await this.calculate(args);
        if (revision === this._revision) this.publishAll(session, this.method.output.slot, value);
    }
}

/**
 * Create a node class for one catalogue. Its selector belongs to this class,
 * so independent providers never share their choices or execution callbacks.
 */
export function calculationNodeType(methods: readonly ICalculationMethod[], invoke: Calculate): new (functionName?: string) => CalculationNode {
    const catalog = new Map(methods.map((method) => [method.name, method]));
    if (!catalog.size || catalog.size !== methods.length) throw new Error("Expected a nonempty catalogue of unique function names");
    for (const { name, inputs } of methods) {
        if (new Set(inputs.map((p) => p.slot)).size !== inputs.length) throw new Error("Duplicate parameter for " + name);
    }
    class ProviderCalculationNode extends CalculationNode {
        public constructor(name = methods[0].name) {
            super(catalog, invoke, name);
        }
    }
    return ProviderCalculationNode;
}
