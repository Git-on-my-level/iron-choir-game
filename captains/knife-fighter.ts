import type { CaptainContext, CaptainDecision } from '../src/agents/sdk';
/** Aggressive close-range captain; best tested on a beam-equipped Needle. */
export function decide(ctx: CaptainContext): CaptainDecision {
    const contacts = ctx.contacts.filter(c => ctx.time - c.seen < 2);
    const target = contacts.sort((a, b) => {
        const score = (c: typeof a): number => Math.hypot(c.x - ctx.self.x, c.y - ctx.self.y) / (c.radius + 50);
        return score(a) - score(b);
    })[0];
    if (ctx.self.capabilities.integrity < 0.15) {
        return { mission: { kind: 'retreat' }, power: { engines: 0.75, weapons: 0.1, shields: 0.15 } };
    }
    return {
        mission: target ? { kind: 'orbit', target: target.id, range: 270, side: -1 } : { kind: 'engage' },
        power: { engines: 0.43, weapons: 0.47, shields: 0.10 },
        focus: 'engines'
    };
}
