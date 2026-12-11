import type { CaptainContext, CaptainDecision } from '../src/agents/sdk';
/** A specialist: never emits movement or targeting orders. */
export function decide(ctx: CaptainContext): CaptainDecision {
    const nearby = ctx.contacts.some(c => ctx.time - c.seen < 2 &&
        Math.hypot(c.x - ctx.self.x, c.y - ctx.self.y) < 700);
    const moving = ctx.mission.kind === 'move' || ctx.mission.kind === 'retreat';
    return {
        power: moving ? { engines: 0.62, weapons: 0.12, shields: 0.26 }
            : nearby ? { engines: 0.20, weapons: 0.47, shields: 0.33 }
                : { engines: 0.40, weapons: 0.15, shields: 0.45 }
    };
}
