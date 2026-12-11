import type { CaptainContext, CaptainDecision } from '../src/agents/sdk';
/** Optional targeting + power specialist. Needs no movement authority.
 * Recall is regrouping, NOT a repair/refund. Ship captains execute actual movement.
 */
export function decide(ctx: CaptainContext): CaptainDecision {
    const flight = ctx.self.flight;
    if (!flight) return { trace: 'No flight decks in this scope.' };
    const damaged = ctx.self.capabilities.integrity < 0.42;
    const readyThreat = ctx.contacts.some(c => !c.neutral && c.assessment !== 'unarmed' &&
        ctx.time - c.seen < 2 && Math.hypot(c.x - ctx.self.x, c.y - ctx.self.y) - c.radius < 8000);
    const mode = damaged ? 'recall' : readyThreat ? 'auto' : 'hold';
    return {
        flightMode: mode,
        power: damaged ? { engines: .48, shields: .42, weapons: .10 }
            : { engines: .18, shields: .28, weapons: .54 },
        trace: `${mode}: ${flight.stock} reserve, ${flight.active} deployed. No material fabrication.`
    };
}
