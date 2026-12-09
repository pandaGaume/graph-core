/**
 * Metadata of a graph item (node, link, graph): a stable `name`, a
 * `displayName`, a `description`, and the text an MCP client reads.
 *
 * Everything about metadata lives here: the types, the guard, the locale
 * lookup, the check, the partial update and the JSON Schema. A client (an
 * editor, an MCP server, a document loader) uses these instead of its own,
 * so every client reads, refuses and changes metadata the same way.
 *
 * `GraphItem` stores the metadata and handles serialize, deserialize and
 * clone (see graph.graphItem.ts); nothing here touches an item.
 */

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
     * region ("fr-CA" falls back to "fr"), then `grammar`. See `grammarFor`.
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

/** The fields of `IMetadata`, in declaration order. */
export const METADATA_FIELDS = ["name", "displayName", "description", "grammar", "grammars", "extensions"] as const;

/** The fields of `IMcpGrammar`, in declaration order. */
export const MCP_GRAMMAR_FIELDS = ["description", "instructions"] as const;

/**
 * The grammar for a locale: the exact code, then its language without the
 * region ("fr-CA" falls back to "fr"), then `grammar`.
 *
 * A translation is returned as it is, never merged with `grammar`. Without a
 * locale, `grammar` is returned. `undefined` when there is no metadata or no
 * grammar applies.
 */
export function grammarFor(metadata: IMetadata | undefined, locale?: string): IMcpGrammar | undefined {
    if (!metadata) {
        return undefined;
    }

    const translations = metadata.grammars;

    if (locale && translations) {
        const exact = translations[locale];

        if (exact) {
            return exact;
        }

        const dash = locale.indexOf("-");

        if (dash > 0) {
            const language = translations[locale.substring(0, dash)];

            if (language) {
                return language;
            }
        }
    }

    return metadata.grammar;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function checkGrammar(value: unknown, path: string, problems: string[]): void {
    if (!isPlainObject(value)) {
        problems.push(`${path} must be an object { description, instructions }`);
        return;
    }

    for (const key of Object.keys(value)) {
        if (!(MCP_GRAMMAR_FIELDS as readonly string[]).includes(key)) {
            problems.push(`${path}: unknown field "${key}"; fields are ${MCP_GRAMMAR_FIELDS.join(", ")}`);
        } else if (typeof value[key] !== "string") {
            problems.push(`${path}.${key} must be a string`);
        }
    }
}

/**
 * Why a value is not a valid `IMetadata`: one message per problem, an empty
 * list when it is valid. Every field is optional; a field that is present
 * must have its declared type, `name` must have no whitespace, and a grammar
 * holds only `description` and `instructions`, as text.
 *
 * `deserialize()` does not call this: a stored document is restored as it
 * is. A client calls it before writing what a user or another program gave.
 */
export function checkMetadata(value: unknown): string[] {
    const problems: string[] = [];

    if (!isPlainObject(value)) {
        return ["metadata must be an object"];
    }

    for (const key of Object.keys(value)) {
        if (!(METADATA_FIELDS as readonly string[]).includes(key)) {
            problems.push(`unknown field "${key}"; fields are ${METADATA_FIELDS.join(", ")}`);
        }
    }

    for (const key of ["name", "displayName", "description"] as const) {
        if (value[key] !== undefined && typeof value[key] !== "string") {
            problems.push(`${key} must be a string`);
        }
    }

    if (typeof value.name === "string" && !/^\S+$/.test(value.name)) {
        problems.push("name must be a non-empty identifier with no whitespace");
    }

    if (value.grammar !== undefined) {
        checkGrammar(value.grammar, "grammar", problems);
    }

    if (value.grammars !== undefined) {
        if (!isPlainObject(value.grammars)) {
            problems.push("grammars must be an object keyed by locale code");
        } else {
            for (const [locale, grammar] of Object.entries(value.grammars)) {
                if (locale.length === 0) {
                    problems.push("grammars: a locale code is empty");
                } else {
                    checkGrammar(grammar, `grammars.${locale}`, problems);
                }
            }
        }
    }

    if (value.extensions !== undefined && !isPlainObject(value.extensions)) {
        problems.push("extensions must be an object");
    }

    return problems;
}

/** A partial change of `IMetadata`: a field given replaces it, `null` removes it. */
export type MetadataPatch = { [K in keyof IMetadata]?: IMetadata[K] | null };

/**
 * The metadata after a partial change. Each field given in `patch` replaces
 * that field as a whole (a new `grammar` does not keep the old
 * `instructions`), `null` removes it, and fields not given are kept.
 * Returns `undefined` when no field is left.
 *
 * Neither argument is modified, and the result shares no object with them.
 * The patch is not checked: call `checkMetadata` on the result first when
 * the patch comes from outside.
 */
export function updateMetadata(current: IMetadata | undefined, patch: MetadataPatch): IMetadata | undefined {
    const next: Record<string, unknown> = current ? structuredClone(current) as Record<string, unknown> : {};

    for (const key of METADATA_FIELDS) {
        if (!Object.prototype.hasOwnProperty.call(patch, key) || patch[key] === undefined) {
            continue;
        }

        if (patch[key] === null) {
            delete next[key];
        } else {
            next[key] = structuredClone(patch[key]);
        }
    }

    return Object.keys(next).length > 0 ? next as IMetadata : undefined;
}

/** JSON Schema (draft 2020-12 subset) of `IMcpGrammar`, for tool schemas. */
export const MCP_GRAMMAR_JSON_SCHEMA = {
    type: "object",
    properties: {
        description: { type: "string", description: "What the graph does, for a client choosing among graphs." },
        instructions: { type: "string", description: "How to drive the graph, for a client that has chosen it." },
    },
    additionalProperties: false,
} as const;

/** JSON Schema (draft 2020-12 subset) of `IMetadata`, for tool schemas. */
export const METADATA_JSON_SCHEMA = {
    type: "object",
    properties: {
        name: { type: "string", pattern: "^\\S+$", description: "Stable identifier: no spaces, never translated." },
        displayName: { type: "string", description: "Human-readable label." },
        description: { type: "string", description: "Human-readable summary." },
        grammar: { ...MCP_GRAMMAR_JSON_SCHEMA, description: "The MCP grammar in the document's language." },
        grammars: {
            type: "object",
            additionalProperties: MCP_GRAMMAR_JSON_SCHEMA,
            description: "Translations of the grammar by locale code (\"fr\", \"fr-CA\"); each replaces grammar as a whole for its locale.",
        },
        extensions: { type: "object", description: "Free additions, under prefixed keys." },
    },
    additionalProperties: false,
} as const;
