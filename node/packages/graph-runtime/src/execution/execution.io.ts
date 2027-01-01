import { IChannel, IRuntimeNode, ISession, inSlotOf } from "./execution.interfaces.js";

/**
 * Walk the runtime node's incoming channels (opsc) and override the
 * supplied defaults with any value that is ready on a channel whose
 * slot matches a defaults key. Channels that are disabled, unmatched,
 * or whose link state is not ready are skipped; their corresponding
 * default carries through unchanged.
 *
 * The pattern factorises the "input wins over editable default" idiom
 * shared by Transform, Attitude and any future node that consumes
 * per-slot scalar / vector / quaternion / etc. inputs:
 *
 *     const eff = resolveSlotInputs(session, this, {
 *         yaw:   this._yaw,
 *         pitch: this._pitch,
 *         roll:  this._roll,
 *     });
 *
 * By default the channel value is consumed (one read clears the token).
 * Pass `{ consume: false }` to peek instead — useful when several
 * downstream nodes should see the same upstream value within one tick.
 */
export function resolveSlotInputs<T extends Record<string, unknown>>(
    session: ISession,
    node: IRuntimeNode,
    defaults: T,
    options?: {
        /** Default true: token is removed from the channel after read. */
        consume?: boolean;
        /**
         * Optional per-value type guard. When supplied, slot values
         * that fail the predicate are silently dropped and the default
         * carries through (the channel is still consumed though, so
         * the upstream producer is not stalled).
         */
        validator?: (slot: string, value: unknown) => boolean;
    }
): T {
    const consume = options?.consume !== false;
    const validator = options?.validator;
    const eff: Record<string, unknown> = { ...defaults };
    const incoming = node.opsc<IChannel>();
    for (const ch of incoming) {
        if (!ch.enabled) continue;
        const slot = String(inSlotOf(ch));
        if (!(slot in eff)) continue;
        const idx = session.graph.links.indexOf(ch);
        if (idx < 0 || !session.linkStates[idx].ready) continue;
        const value = consume ? session.consume(idx) : session.peek(idx);
        if (validator && !validator(slot, value)) continue;
        eff[slot] = value;
    }
    return eff as T;
}

/**
 * The first outgoing channel in attachment order that belongs to this
 * session's graph selects the source slot, even when disabled. Publish
 * to every enabled channel of that slot in the same graph.
 * Returns true if at least one channel received a publish call.
 */
export function publishToFirstOutput(session: ISession, node: IRuntimeNode, value: unknown): boolean {
    const outs = node.onsc<IChannel>();
    if (outs.length === 0) return false;
    const links = session.graph.links;
    let firstSlot: IChannel["slot"] | undefined;
    let published = false;
    for (const link of outs) {
        if (firstSlot !== undefined && link.slot !== firstSlot) continue;
        const idx = links.indexOf(link);
        if (idx < 0) continue;
        firstSlot ??= link.slot;
        if (!link.enabled) continue;
        session.publish(idx, value);
        published = true;
    }
    return published;
}
