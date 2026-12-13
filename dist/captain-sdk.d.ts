// IRON CHOIR public authoring contracts. Generated from src/core/types.ts.
/** Transport-neutral contracts. Units: metres, seconds, radians, MW, MJ. */
export type Team = 0 | 1;

export type VisibilityMode = 'sensors' | 'civic' | 'open';

export type BatteryLayout = 'axial' | 'recessed' | 'broadside' | 'distributed';

/** Deployment survey, not a live copy of a hidden ship. No systems or health fields. */
export interface ChartedStructure {
    id: string;
    name: string;
    x: number;
    y: number;
    angle: number;
    radius: number;
    walls: {
        x: number;
        y: number;
        width: number;
        height: number;
    }[];
}

export interface NavigationChart {
    name: string;
    structures: ChartedStructure[];
    nodes: Vec[];
    labels: {
        text: string;
        point: Vec;
    }[];
}

export type WingKind = 'interceptor' | 'bomber';

export type FlightMode = 'auto' | 'hold' | 'recall' | 'defend' | 'assault';

export interface FlightStatus {
    stranded?: number;
    bays: number;
    stock: number;
    active: number;
    available: number;
    mode: FlightMode;
    progress: number;
    reason: string;
    mustering?: number;
    sorties?: number;
    phase?: string;
}

export type Channel = 'movement' | 'targeting' | 'power' | 'doctrine';

export type PartKind = 'choir' | 'bell' | 'staticfan' | 'lance' | 'sabot' | 'flechette' | 'siphon' | 'nanoforge' | 'firecontrol' | 'heatsink' | 'relay' | 'armor' | 'structure' | 'reactor' | 'capacitor' | 'bus' | 'engine' | 'thruster' | 'railgun' | 'beam' | 'missile' | 'pd' | 'shield' | 'sensor' | 'comms' | 'jammer' | 'plasma' | 'torpedo' | 'flak' | 'repair' | 'scanner' | 'cargo' | 'anchor' | 'bomb' | 'ion' | 'shard' | 'hangar' | 'resonator' | 'grapple' | 'brain' | 'claw' | 'spore';

export type HullId = 'petrel' | 'sundog' | 'cairn' | 'chime' | 'fulmar' | 'mooring' | 'saros' | 'moraine' | 'hospice' | 'bellwether' | 'censer' | 'veilfin' | 'needle' | 'cormorant' | 'bastion' | 'leviathan' | 'lancer' | 'bulwark' | 'tender' | 'atlas' | 'regent' | 'dominion' | 'sovereign' | 'wayfarer' | 'district' | 'orison' | 'crescent' | 'talon' | 'lyra' | 'seraph' | 'aureole' | 'eidolon' | 'umbra' | 'mule' | 'gnath' | 'vesper' | 'myriarch' | 'bastionleaf';

export interface Vec {
    x: number;
    y: number;
}

export type WeaponKind = 'choir' | 'bell' | 'staticfan' | 'lance' | 'sabot' | 'flechette' | 'siphon' | 'railgun' | 'beam' | 'missile' | 'plasma' | 'torpedo' | 'flak' | 'bomb' | 'ion' | 'shard' | 'claw' | 'spore';

export type UtilityKind = 'lookout' | 'sentinel' | 'ballast' | 'nanoforge' | 'firecontrol' | 'heatsink' | 'relay' | 'standard' | 'repair' | 'scanner' | 'cargo' | 'carrier' | 'resonator' | 'grapple';

export type ReactorType = 'stable' | 'fusion' | 'volatile' | 'pulse';

export type ArmorLayout = 'uniform' | 'citadel' | 'prow' | 'spaced';

export type ArmorMaterial = 'steel' | 'ceramic' | 'ablative';

export type TileStyle = 'plates' | 'bulkheads' | 'truss';

export type TargetPolicy = 'threat' | 'nearest' | 'finish';

export type HullMod = 'caliber' | 'field' | 'plating' | 'vector' | 'screen' | 'mender' | 'dynamo' | 'deck' | 'relay';

export interface Blueprint {
    /** Repeated entries denote successive ranks on this hull. */
    mods?: readonly HullMod[];
    wing?: WingKind;
    flightMode?: FlightMode;
    /** Quarters of deck capacity reserved for bombers. Explicit endpoints retain both designs. */
    wingMix?: 0 | 1 | 2 | 3 | 4;
    batteryLayout?: BatteryLayout;
    reactorType?: ReactorType;
    armorLayout?: ArmorLayout;
    armorMaterial?: ArmorMaterial;
    armorLayers?: number;
    tileStyle?: TileStyle;
    shieldRadius?: number;
    targetPolicy?: TargetPolicy;
    hull: HullId;
    name: string;
    armor: number;
    reactor: number;
    engine: number;
    weapon: WeaponKind;
    utility?: UtilityKind;
    defense: 'shield' | 'pd' | 'jammer' | 'flak' | 'none';
    redundancy: boolean;
    doctrine: DoctrineId;
}

export type DoctrineId = 'triage' | 'picket' | 'crossfire' | 'siege' | 'mauler' | 'stalker' | 'broodguard' | 'balanced' | 'interceptor' | 'artillery' | 'escort' | 'aggressive' | 'sentry' | 'broadside' | 'bomber' | 'carrier' | 'pusher';

export interface Power {
    /** Independent recovery policy, owned by the existing power channel. */
    regeneration?: 'auto' | 'hold' | 'burst';
    mode?: 'normal' | 'charge' | 'burst';
    engines: number;
    weapons: number;
    shields: number;
}

export type TacticalRole = 'triage' | 'picket' | 'crossfire' | 'siege' | 'engage' | 'melee' | 'guard' | 'launch-support' | 'fire-support' | 'screen' | 'ram' | 'recover' | 'withdraw' | 'ordered';

export interface TacticalOption {
    role: TacticalRole;
    score: number;
    eligible: boolean;
    reason: string;
    target?: string;
    ally?: string;
}

export interface TacticalPlan extends TacticalOption {
    since: number;
    committedUntil: number;
    alternatives: TacticalOption[];
    progress?: {
        distance: number;
        since: number;
        shots: number;
        work?: number;
        stalled: boolean;
        attempts: number;
    };
}

export interface GrowthStatus {
    phase: 'idle' | 'mending' | 'budding' | 'blocked' | 'exhausted' | 'inert';
    reason: string;
    slot?: number;
    work: number;
    needed: number;
    regrown: number;
}

export interface RegenerationStatus {
    phase: 'idle' | 'surging' | 'recharging' | 'delayed' | 'depleted' | 'inert';
    reason: string;
    charge: number;
    capacity: number;
    passiveRate: number;
    burstRate: number;
    rechargeRate: number;
    delay: number;
    active: boolean;
    passiveRestored: number;
    burstRestored: number;
    workSpent: number;
}

export interface Capabilities {
    passiveRepairRate?: number;
    burstRepairRate?: number;
    regenCharge?: number;
    regenCapacity?: number;
    regenRecharge?: number;
    serviceRate?: number;
    serviceStock?: number;
    serviceRange?: number;
    fireControl?: number;
    cooling?: number;
    relay?: number;
    brains?: number;
    controlledFraction?: number;
    meleeReach?: number;
    grappleForce?: number;
    grappleRange?: number;
    regrowthMass?: number;
    missingTissue?: number;
    hangars?: number;
    reserveCraft?: number;
    launchReady?: number;
    shieldCoupling?: number;
    openness?: number;
    anchored?: boolean;
    discharge?: number;
    shieldRadius?: number;
    tracking?: number;
    repairRate: number;
    repairStock: number;
    scanBoost: number;
    mass: number;
    integrity: number;
    generation: number;
    stored: number;
    powerUse: number;
    thrust: number;
    acceleration: number;
    turn: number;
    maxSpeed: number;
    weapons: number;
    armed: number;
    firepower: number;
    sensors: number;
    comms: number;
    jammer: number;
    shieldMax: number[];
    shieldRegen: number[];
    engines: number;
    sections: number;
    networks: number;
}

export type MissionKind = 'push' | 'broadside' | 'strike' | 'ram' | 'engage' | 'move' | 'hold' | 'orbit' | 'escort' | 'retreat' | 'flank';

export interface Mission {
    kind: MissionKind;
    point?: Vec;
    target?: string;
    range?: number;
    side?: number;
    leash?: number;
    facing?: number;
}

export interface NavigationStatus {
    rockRoute?: boolean; // One captain update only, never inherited by a fragment.
    phase: string;
    reason?: string;
    range?: number;
    desiredRange?: number;
    closingSpeed?: number;
    /** Metres; null if the current drive capability cannot stop the present motion. */
    brakingDistance: number | null;
    avoiding?: string;
}

export interface CombatTelemetry {
    contactHits?: number;
    contactDamage?: number;
    contactShieldDamage?: number;
    restored?: number;
    serviceSeconds?: number;
    shots: number;
    shieldDamage: number;
    hullDamage: number;
    ionDrain: number;
    supportSeconds: number;
    primaryShots: number;
    secondaryShots: number;
    lastVolley?: number;
    blocked?: string;
    defenseShots?: number;
    coolingMounts?: number;
    acquiringMounts?: number;
}

export interface SupportStatus {
    phase: 'standby' | 'approach' | 'repairing' | 'blocked' | 'exhausted' | 'offline';
    reason: string;
    target?: string;
    restored: number;
    stock: number;
}

export type PilotAbility = 'boost' | 'reverse' | 'pounce' | 'breach' | 'slide' | 'brake' | 'pivot' | 'salvo' | 'scramble' | 'barrage';

export interface Contact {
    carrierEstimate?: number;
    massEstimate?: number;
    mobilityEstimate?: number;
    root?: string;
    revision?: number;
    neutral?: boolean;
    threat?: number;
    armedEstimate?: number;
    assessment?: 'armed' | 'unarmed' | 'unknown';
    lastFire?: number;
    signature?: 'emission' | 'track';
    snapshot?: {
        organic?: boolean;
        pulse?: boolean;
        compound?: boolean;
        angle: number;
        radius: number;
        hull: Vec[];
        tiles: ContactTile[];
        shields: number[];
        shieldRadius: number;
    };
    id: string;
    name: string;
    team: Team;
    x: number;
    y: number;
    vx: number;
    vy: number;
    bearing: number;
    hull: HullId | 'unknown';
    confidence: number;
    seen: number;
    radius: number;
    quality: number;
}

export interface ContactTile {
    x: number;
    y: number;
    width: number;
    height: number;
    shape: 'rect' | 'wedge' | 'truss';
    wedgeSide: number;
    kind: PartKind;
    health: number;
}

export interface OrderRequest {
    type: 'mission' | 'power' | 'target' | 'doctrine' | 'release' | 'manual' | 'flight' | 'ability';
    ability?: PilotAbility;
    boostSide?: 'port' | 'starboard';
    flightMode?: FlightMode;
    ships: string[];
    mission?: Mission;
    power?: Power;
    doctrine?: DoctrineId;
    target?: string;
    focus?: 'center' | 'engines' | 'weapons' | 'reactors' | 'brain';
    targetPolicy?: TargetPolicy;
    duration?: number;
    priority?: number;
    manual?: {
        heading: number;
        throttle: number;
        strafe: number;
        /** When present, yaw and thrust are direct ship-relative inputs. Omit for heading control. */
        turn?: number;
        brake?: boolean;
    };
    channels?: Channel[];
    note?: string;
}

export interface Receipt {
    ok: boolean;
    status: 'accepted' | 'partial' | 'rejected';
    applied: string[];
    rejected: {
        ship: string;
        reason: string;
    }[];
    tick: number;
    message: string;
}

export interface BattleEvent {
    seq: number;
    tick: number;
    time: number;
    kind: 'order' | 'damage' | 'split' | 'system' | 'contact' | 'agent';
    text: string;
    team: Team;
    ship?: string;
    actor?: string;
}

export interface Terrain {
    id: string;
    kind: 'asteroid' | 'nebula';
    x: number;
    y: number;
    radius: number;
    seed: number;
    vx?: number;
    vy?: number;
    angle?: number;
    omega?: number;
    mass?: number;
    hp?: number;
    maxHp?: number;
    fracture?: number;
    rim?: boolean;
}

export interface Objective {
    arrived?: number;
    required?: number;
    beacon?: string;
    kind: 'extract' | 'control' | 'rendezvous' | 'reactor' | 'survival';
    title: string;
    point: Vec;
    radius: number;
    targetRoot?: string;
    payloadId?: number;
    duration: number;
    progress: [
        number,
        number
    ];
    contested: boolean;
    deadline?: number;
    outcome?: 'success' | 'failure';
}

export interface SiegeStatus {
    wave: number;
    next: number;
    interval: number;
    activeLimit: number;
    deferred: number;
    arrived: number;
    targetRoot: string;
}

export interface OperationBounds {
    radius: number;
    center: Vec;
    band: number;
    stormRadius?: number;
}

export interface OwnShipView {
    regeneration?: RegenerationStatus;
    tactical?: TacticalPlan;
    growth?: GrowthStatus;
    support?: SupportStatus;
    combat?: CombatTelemetry;
    push?: {
        wreck: string;
        goal: Vec;
        phase: string;
        force: number;
        plannedSpeed?: number;
        runway?: number;
        flightTime?: number;
        miss?: number;
    };
    flight?: FlightStatus;
    sortie?: {
        carrierRoot: string;
        bayId: number;
        serial: number;
        home: string;
    };
    id: string;
    name: string;
    hull: HullId;
    x: number;
    y: number;
    vx: number;
    vy: number;
    heading: number;
    capabilities: Capabilities;
    power: Power;
    shields: number[];
    mission: Mission;
    activeBy: Record<Channel, string>;
    trace: string;
    navigation: NavigationStatus;
    doctrine: DoctrineId;
}

export interface Observation {
    bounds?: OperationBounds;
    siege?: SiegeStatus;
    visibility?: VisibilityMode;
    chart?: NavigationChart;
    objective?: Objective;
    version: 1;
    tick: number;
    time: number;
    actor: string;
    permissions: {
        scope: 'all' | string[];
        channels: Channel[];
        priority: number;
        canDelegate: boolean;
        canInstallCode: boolean;
        expires: number;
        observation: 'fleet' | 'scope';
        parent?: string;
    };
    ships: OwnShipView[];
    contacts: Contact[];
    terrain: Terrain[];
    events: BattleEvent[];
    summary: {
        controlled: number;
        visibleContacts: number;
    };
    cursor: number;
}

export interface CaptainContext {
    tick: number;
    time: number;
    self: OwnShipView;
    contacts: Contact[];
    mission: Mission;
    memory: unknown;
}

export interface CaptainDecision {
    flightMode?: FlightMode;
    mission?: Mission;
    power?: Power;
    target?: string;
    focus?: 'center' | 'engines' | 'weapons' | 'reactors' | 'brain';
    targetPolicy?: TargetPolicy;
    memory?: unknown;
    trace?: string;
}
