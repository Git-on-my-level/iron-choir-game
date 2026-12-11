import type { CaptainContext, CaptainDecision } from '../src/agents/sdk';
/** Stay at standoff range. Hysteresis avoids changing posture on every sensor update. */
export function decide(ctx: CaptainContext): CaptainDecision {
    const memory = (ctx.memory ?? {}) as {
        withdrawing?: boolean;
        decisions?: number;
    };
    const shieldCapacity = ctx.self.capabilities.shieldMax.reduce((a, b) => a + b, 0);
    const shield = shieldCapacity > 0
        ? ctx.self.shields.reduce((a, b) => a + b, 0) / shieldCapacity : 1;
    const withdrawing = ctx.self.capabilities.integrity < 0.25 ||
        (shieldCapacity > 0 && shield < (memory.withdrawing ? 0.65 : 0.18));
    const target = ctx.contacts.filter(c => ctx.time - c.seen < 2)
        .sort((a, b) => Math.hypot(a.x - ctx.self.x, a.y - ctx.self.y) -
        Math.hypot(b.x - ctx.self.x, b.y - ctx.self.y))[0];
    return {
        mission: withdrawing ? { kind: 'retreat' } : target
            ? { kind: 'orbit', target: target.id, range: 620, side: 1 }
            : { kind: 'engage' },
        power: withdrawing
            ? { engines: 0.65, weapons: 0.05, shields: 0.30 }
            : { engines: 0.3, weapons: 0.45, shields: 0.25 },
        focus: 'engines',
        memory: { withdrawing, decisions: (memory.decisions ?? 0) + 1 }
    };
}
