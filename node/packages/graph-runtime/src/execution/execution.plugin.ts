import { type ILinkRegistry, type INodeRegistry } from "./execution.registry.js";

/**
 * What a plugin receives when it is activated, without anything of the studio: where to register its
 * node and link types, and how to find its files.
 */
export interface IPluginContext {
    /** Identifier of the plugin or sub-plugin that receives this context, e.g. "Physics.Electric.Motor.DC". */
    readonly id: string;
    readonly nodes: INodeRegistry;
    readonly links: ILinkRegistry;
    /** The property editors of the studio, when there is one. The studio declares their type. */
    readonly editors?: unknown;
    /** Resolve a plugin-relative path to an absolute URL for asset loading. */
    assetUrl(relativePath: string): string;
}

/** A set of node types, registered by `activate`, with optional sub-plugins by identifier. */
export interface IPlugin {
    activate(ctx: IPluginContext): void | Promise<void>;
    deactivate?(): void;
    readonly subPlugins?: Record<string, IPlugin>;
}
