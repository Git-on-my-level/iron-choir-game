import type { CaptainContext, CaptainDecision } from '../src/agents/sdk';
/** An optional movement/power specialist, not an omniscient salvage script.
 * The stock push executor chooses contact points, drives, and releases with real reaction force.
 * No target field asks the executor to select only currently observed suitable wreck material.
 */
export function decide(ctx: CaptainContext): CaptainDecision {
    if ((ctx.self.capabilities.grappleForce || 0) <= 0) return { trace: 'No supplied grapple hardware.' };
    const threats = ctx.contacts.filter(c => !c.neutral && c.assessment === 'armed' && ctx.time - c.seen < 1);
    const target = threats.sort((a, b) => b.radius - a.radius)[0];
    return {
        mission: { kind: 'push', point: target ? { x: target.x, y: target.y } : undefined },
        power: { engines: .58, weapons: .32, shields: .10 },
        trace: target ? `Search observed wrecks; drive toward ${target.name}.` : 'No current hostile bearing; retain local salvage autonomy.'
    };
}
