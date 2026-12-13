/** Transport-neutral contracts. Units: metres, seconds, radians, MW, MJ. */
export type Team = 0 | 1;
export type VisibilityMode = 'sensors' | 'civic' | 'open';
export type BatteryLayout = 'axial' | 'recessed' | 'broadside' | 'distributed';
/** Deployment survey, not a live copy of a hidden ship. No systems or health fields. */
export interface ChartedStructure {id:string;name:string;x:number;y:number;angle:number;radius:number;walls:{x:number;y:number;width:number;height:number}[];}
export interface NavigationChart {name:string;structures:ChartedStructure[];nodes:Vec[];labels:{text:string;point:Vec}[];}

export type WingKind = 'interceptor' | 'bomber';
export type FlightMode = 'auto' | 'hold' | 'recall' | 'defend' | 'assault';
export interface FlightDeck {launchOffset?:Vec; exitOffset?:Vec; exitPath?:Vec[]; protected?:boolean; stock:number; bombers?:number; capacity:number; activeLimit:number; progress:number; cycle:number; wing:WingKind; dryMass:number; craftMass:number; serial:number;}
export interface FlightStatus {stranded?:number; bays:number; stock:number; active:number; available:number; mode:FlightMode; progress:number; reason:string; mustering?:number; sorties?:number; phase?:string;}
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
export type HullMod = 'caliber'|'field'|'plating'|'vector'|'screen'|'mender'|'dynamo'|'deck'|'relay';
export interface Blueprint {
    /** Repeated entries denote successive ranks on this hull. */
    mods?:readonly HullMod[];
    wing?:WingKind; flightMode?:FlightMode;
    /** Quarters of deck capacity reserved for bombers. Explicit endpoints retain both designs. */
    wingMix?:0|1|2|3|4;
    batteryLayout?: BatteryLayout;
    reactorType?: ReactorType; armorLayout?: ArmorLayout; armorMaterial?: ArmorMaterial; armorLayers?: number; tileStyle?: TileStyle; shieldRadius?: number; targetPolicy?: TargetPolicy;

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
export interface Doctrine {
    id: DoctrineId;
    name: string;
    range: number;
    aggression: number;
    retreat: number;
    orbit: number;
    leash: number;
    focus: 'center' | 'engines' | 'weapons' | 'reactors' | 'brain';
    approach: Power;
    attack: Power;
    withdraw: Power;
    recovery?:{enter:number;exit:number;reserveLow:number;reserveReady:number;min:number;max:number;cooldown:number};
    behavior?:'melee'|'regenerate'|'guard'|'triage'|'picket'|'crossfire'|'siege';
}
export interface Power {
    /** Independent recovery policy, owned by the existing power channel. */
    regeneration?: 'auto' | 'hold' | 'burst';
    mode?: 'normal' | 'charge' | 'burst';
    engines: number;
    weapons: number;
    shields: number;
}
export interface Part {
    /** Mechanical role is independent of its surviving structural/armor backing. */
    armored?:boolean;
    passiveRepair?:number; regenCharge?:number; regenCapacity?:number; regenRecharge?:number;
    fireControl?:number; coolingMultiplier?:number; serviceRange?:number; serviceRate?:number;
    fireWarmup?:{target:string;progress:number;lastValid:number};
    controlSource?:boolean; controlRequired?:boolean; controlConductor?:boolean; controlled?:boolean;
    repairMultiplier?:number; organ?:string;
    /** An anatomical slot is design identity; id remains unique physical material identity. */
    anatomySlot?:number; grownAt?:number; biomassDensity?:number; dryMass?:number;
    deck?:FlightDeck; shieldBoost?:number;
    closeDefense?:boolean; defenseHeat?:number; defenseCooling?:boolean; defenseTrack?:{target:string;lock:number};
    mountArc?:number; aimHeading?:number; primary?:boolean; lastShot?:number;
    supportMount?:'defense'|'deck'; // Automatic guns outside the fitted battery, even when the weapon kinds match.
    pairedMount?:'main'|'flak'; // Added by the matching pair of hull upgrades.
    width?: number; height?: number; spanX?: number; spanY?: number;
    shape?: 'rect' | 'wedge' | 'truss'; wedgeSide?: number;
    material?: ArmorMaterial; layer?: number; mountHeading?: number; weaponScale?: number;
    dischargeRate?: number; breachEnergy?: number; breachRadius?: number;

    id: number;
    gx: number;
    gy: number;
    x: number;
    y: number;
    kind: PartKind;
    hp: number;
    maxHp: number;
    mass: number;
    demand: number;
    output: number;
    charge: number;
    maxCharge: number;
    supplied: number;
    cooldown: number;
    sector: number;
    links: number[];
    bus: number;
    connected: boolean;
}
export type TacticalRole = 'triage'|'picket'|'crossfire'|'siege'|'engage'|'melee'|'guard'|'launch-support'|'fire-support'|'screen'|'ram'|'recover'|'withdraw'|'ordered';
export interface TacticalOption {role:TacticalRole;score:number;eligible:boolean;reason:string;target?:string;ally?:string;}
export interface TacticalPlan extends TacticalOption {
    since:number;committedUntil:number;alternatives:TacticalOption[];
    progress?:{distance:number;since:number;shots:number;work?:number;stalled:boolean;attempts:number};
}
export interface Morphology {
    slots:{part:Part;neighbors:number[]}[];nextPartId:number;originalMass:number;
}
export interface GrowthStatus {phase:'idle'|'mending'|'budding'|'blocked'|'exhausted'|'inert';reason:string;slot?:number;work:number;needed:number;regrown:number;}
export interface RegenerationStatus {phase:'idle'|'surging'|'recharging'|'delayed'|'depleted'|'inert';reason:string;charge:number;capacity:number;passiveRate:number;burstRate:number;rechargeRate:number;delay:number;active:boolean;passiveRestored:number;burstRestored:number;workSpent:number;}
export interface Capabilities {
    passiveRepairRate?:number; burstRepairRate?:number; regenCharge?:number; regenCapacity?:number; regenRecharge?:number;
    serviceRate?:number; serviceStock?:number; serviceRange?:number; fireControl?:number; cooling?:number; relay?:number;
    brains?:number; controlledFraction?:number; meleeReach?:number;
    grappleForce?:number; grappleRange?:number;
    regrowthMass?:number; missingTissue?:number;
    hangars?:number; reserveCraft?:number; launchReady?:number; shieldCoupling?:number; openness?:number;
    anchored?: boolean; discharge?: number; shieldRadius?: number; tracking?: number;
    repairRate: number; repairStock: number; scanBoost: number;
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
export interface Intent {
    flightMode?:FlightMode;
    id: number;
    actor: string;
    channel: Channel;
    priority: number;
    until: number;
    issued: number;
    mission?: Mission;
    power?: Power;
    doctrine?: DoctrineId;
    focus?: string;
    targetPolicy?: TargetPolicy;
    target?: string;
    manual?: {
        heading: number;
        throttle: number;
        strafe: number;
        /** When present, yaw and thrust are direct ship-relative inputs. Omit for heading control. */
        turn?:number;
        brake?:boolean;
    };
    note?: string;
}
export interface NavigationStatus {
    rockRoute?:boolean; // One captain update only, never inherited by a fragment.
    phase: string;
    reason?:string;
    range?: number;
    desiredRange?: number;
    closingSpeed?: number;
    /** Metres; null if the current drive capability cannot stop the present motion. */
    brakingDistance: number | null;
    avoiding?: string;
}
export interface CombatTelemetry {contactHits?:number;contactDamage?:number;contactShieldDamage?:number;restored?:number;serviceSeconds?:number;shots:number; shieldDamage:number; hullDamage:number; ionDrain:number; supportSeconds:number; primaryShots:number; secondaryShots:number; lastVolley?:number; blocked?:string; defenseShots?:number; coolingMounts?:number; acquiringMounts?:number;}
export interface SupportStatus {phase:'standby'|'approach'|'repairing'|'blocked'|'exhausted'|'offline';reason:string;target?:string;restored:number;stock:number;}
export interface ManeuverMemory {target:string;phase:'approach'|'brace'|'relocate';since:number;side:number;bearing:number;shots:number;cycles:number;}
export type PilotAbility = 'boost' | 'reverse' | 'pounce' | 'breach' | 'slide' | 'brake' | 'pivot' | 'salvo' | 'scramble' | 'barrage';
export interface Ship {
    abilityReady?:Partial<Record<PilotAbility,number>>; // Earliest legal simulation tick
    boostUntil?:number;
    boostSide?:'port'|'starboard';
    reverseUntil?:number; // Like boost, active thrust stays with the original controller on split.
    driveBurn?:{id:'pounce'|'breach'|'slide'|'brake'|'pivot';until:number;heading:number;returning?:boolean};
    springUntil?:number; // one earned escape on the original controller
    pivotBrakeUntil?:number; // Remaining counter-thrust only, never another turn.
    scrambleUntil?:number;
    barrageUntil?:number;
    barrageActor?:string; // Only this actor’s manual movement can opt into bite braking.
    regeneration?:RegenerationStatus;lastHullDamage?:number;
    support?:SupportStatus; maneuver?:ManeuverMemory;
    combat?:CombatTelemetry;
    shieldDisruption?:number[];
    departure?:{carrierRoot:string;bayId:number;points:Vec[];cursor:number};
    pushPlan?:{wreck:string;goal:Vec;phase:'approach'|'couple'|'drive'|'release';began:number;lastActive?:number;
        enemy?:string;origin?:Vec;plannedSpeed?:number;runway?:number;flightTime?:number;miss?:number;lastDistance?:number;progressAt?:number;};
    salvageHistory?:{root:string;until:number}[]; salvageRetry?:number;
    targetCommit?:{id:string;since:number};
    lastPushedBy?:{id:string;team:Team;time:number};
    grapple?:{target:string;part:number;point:Vec;force:number};
    attackLane?:{target:string;side:number;};

    flight?:FlightStatus; sortie?:{carrierRoot:string;bayId:number;serial:number;home:string};
    flightCheck?:number; holdAt?:Vec;
    wingPlan?:{phase:'muster'|'attack'|'recover';since:number;cycle:number;target?:string};
    wingAssigned?:number; wingLaunchedAt?:number;
    assault?:{target:string;revision:number;checked:number;path:Vec[];cursor:number;aim:Vec;phase:'ingress'|'release'|'egress';fired:number;began:number;kind:PartKind};
    assaultRetry?:number;

    tactical?:TacticalPlan;
    engagement?:{target:string;mount:number;since:number;heading?:number;failedMount?:number};
    morphology?:Morphology;growth?:GrowthStatus;growthBlocked?:Array<{slot:number;until:number}>;
    materialRevision?:number;
    trafficSlot?:{anchor:string;index:number};
    turnWaitSince?:number;
    behaviorMemory?:{resting:boolean;since:number;anchor?:Vec};
    compound?:boolean;
    broadside?:{target:string;side:number};
    attackRun?:{target:string;phase:'approach'|'release'|'egress'|'rearm';side:number;surface:Vec;normal:Vec;tangent:Vec;start:Vec;release:Vec;exit:Vec;began:number;firedAtStart:number};
    lastBombRelease?:number;
    chartRoute?:{goal:Vec;points:Vec[];checked:number;blocked:boolean};

    cellSize?: number; neutral?: boolean; stationGroup?: string; home?: Vec; lastFired?: number; lastSearch?: number;
    structuralGraph?: Map<number, number[]>;
    powerGroups?: Part[][]; powerGroupsRevision?: number;
    avoidance?:{tick:number;velocity:Vec;obstacle?:string;turnBlocked?:boolean};
    staticParts?: {revision:number; alive:Part[]; modules:Part[]; mass:number; integrity:number; openness:number};
    search?: {x:number;y:number;until:number};
    aimQuality?: number;

    id: string;
    root: string;
    name: string;
    hull: HullId;
    team: Team;
    x: number;
    y: number;
    vx: number;
    vy: number;
    angle: number;
    omega: number;
    parts: Part[];
    grid: Map<string, Part>;
    offsetX: number;
    offsetY: number;
    radius: number;
    collisionHull: Vec[];
    inertia: number;
    collisionGraceUntil: number;
    lastImpact?: { time: number; speed: number; damage: number };
    desiredVelocity?: Vec;
    controlForce?: Vec;
    navigation: NavigationStatus;
    flankAnchor?: { key: string; axis: Vec };
    originalMass: number;
    originalParts: number;
    cap: Capabilities;
    shields: number[];
    flash: number[];
    power: Power;
    doctrine: DoctrineId;
    intents: Intent[];
    currentMission: Mission;
    activeBy: Record<Channel, string>;
    trace: string;
    aim?: string;
    desired: Vec;
    desiredAngle: number;
    throttle: number;
    dirty: boolean;
    revision: number;
    hitFlash: number;
    initial: Blueprint;
    damageDealt: number;
    damageTaken: number;
    customCaptain?: string;
    captainMemory: unknown;
}
export interface Contact {
    carrierEstimate?:number; massEstimate?:number; mobilityEstimate?:number;
    root?: string; revision?: number; neutral?: boolean;
    threat?: number; armedEstimate?: number; assessment?: 'armed'|'unarmed'|'unknown';
    lastFire?: number; signature?: 'emission'|'track';
    snapshot?: { organic?:boolean; pulse?:boolean; compound?:boolean; angle:number; radius:number; hull:Vec[]; tiles:ContactTile[]; shields:number[]; shieldRadius:number };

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
export interface ContactTile {x:number;y:number;width:number;height:number;shape:'rect'|'wedge'|'truss';wedgeSide:number;kind:PartKind;health:number;}
export interface Actor {
    id: string;
    name: string;
    team: Team;
    scope: 'all' | string[];
    observe: 'fleet' | 'scope';
    channels: Channel[];
    priority: number;
    canDelegate: boolean;
    parent?: string;
    expires: number;
    enabled: boolean;
    kind: 'player' | 'local' | 'external';
    policy?: DoctrineId;
    canInstallCode?: boolean;
}
export interface OrderRequest {
    type: 'mission' | 'power' | 'target' | 'doctrine' | 'release' | 'manual' | 'flight' | 'ability';
    ability?: PilotAbility;
    boostSide?:'port'|'starboard';
    flightMode?:FlightMode;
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
        turn?:number;
        brake?:boolean;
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
export interface Projectile {
    salvo?:boolean;
    bank?:'auxiliary'|'extra'; // Unset for ordinary fitted mounts.
    guidanceAim?:Vec; guidanceTurn?:number; caliber?:number;

    splashScale?: number; launchInside?: string;
    id: number;
    kind: WeaponKind;
    team: Team;
    source: string;
    x: number;
    y: number;
    px: number;
    py: number;
    vx: number;
    vy: number;
    damage: number;
    life: number;
    target?: string;
    penetration: number;
    trail: Vec[];
}
export interface Effect {
    weapon?:WeaponKind;
    kind: 'bite' | 'blood' | 'grapple' | 'launch' | 'ion' | 'spark' | 'blast' | 'beam' | 'debris' | 'shield' | 'impact' | 'flak' | 'repair' | 'breach' | 'muzzle';
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    size: number;
    team: Team;
    strength?: number;
    ships?: string[];
    to?: Vec;
    angle?: number;
}
export interface Terrain {
    id: string;
    kind: 'asteroid' | 'nebula';
    x: number;
    y: number;
    radius: number;
    seed: number;
    vx?:number; vy?:number; angle?:number; omega?:number; mass?:number;
    hp?:number; maxHp?:number; fracture?:number; rim?:boolean;
}
export interface Objective {
 arrived?: number; required?: number;
 beacon?: string;
 kind: 'extract' | 'control' | 'rendezvous' | 'reactor' | 'survival'; title: string; point: Vec; radius: number; targetRoot?: string; payloadId?: number; duration: number; progress: [number, number]; contested: boolean; deadline?: number; outcome?: 'success' | 'failure';
}
export interface SiegeStatus {wave:number; next:number; interval:number; activeLimit:number; deferred:number; arrived:number; targetRoot:string;}
export type SimulationPhase = 'arrivals'|'sensors-intent'|'resources'|'motion-contact'|'weapons'|'structure'|'telemetry';
export interface SimulationDiagnostics {phase:SimulationPhase; phases:SimulationPhase[]; activeBodies:number; passiveBodies:number; spatialQueries:number; spatialCandidates:number; bruteCandidates:number;}
export interface OperationBounds { radius:number; center:Vec; band:number; stormRadius?:number; }
export interface World {
    diagnostics?:SimulationDiagnostics;
    siege?:SiegeStatus;

    visibility?:VisibilityMode; chart?:NavigationChart;
    rockBodies?:Map<string,Ship>; asteroidMassDust?:number; asteroidRevision?:number;
    reinforcements?:{team:Team;remaining:number;size:number;interval:number;next:number;blueprint:Blueprint;point:Vec;target:string};
 objective?: Objective;
 afterControl?: { point: Vec; radius: number; required: number; seconds: number };
    version: 1;
    seed: number;
    rng: number;
    tick: number;
    time: number;
    nextId: number;
    ships: Ship[];
    projectiles: Projectile[];
    effects: Effect[];
    terrain: Terrain[];
    actors: Actor[];
    events: BattleEvent[];
    eventSeq: number;
    contacts: [
        Map<string, Contact>,
        Map<string, Contact>
    ];
    localContacts: Map<string, Contact[]>;
    mode: string;
    width: number;
    height: number;
    paused: boolean;
    speed: number;
    omniscient: boolean;
    commandLog: {
        tick: number;
        actor: string;
        order: OrderRequest;
    }[];
    initialConfig: ScenarioConfig;
    winner: Team | null;
    ended: boolean;
    metrics: {
        stormDamage?: number;
        shots: number;
        hits: number;
        splits: number;
        partsLost: number;
        rejected: number;
        collisions: number;
        collisionDamage: number;
        /** All same-team physical contacts, including recontact within one broken root. */
        friendlyCollisionDamage?: number;
        friendlyFleetCollisionDamage?: number;
        friendlyFragmentCollisionDamage?: number;
        intercepted: number; repaired: number; remoteRepaired?:number; serviceSpent?:number; serviceBlocked?:number; siegeCycles?:number; craftLaunched?:number; reserveLost?:number; energyDrained?:number; rocksFractured?:number; rockDamage?:number; wingSorties?:number; grappleSeconds?:number; grappleImpulse?:number; debrisImpacts?:number; debrisDamage?:number;debrisStationDamage?:number; shieldSuppressed?:number; weakpointRuns?:number; weakpointReleases?:number; underShieldHits?:number; waves?:number; wreckReleases?:number; fastestWreckRelease?:number; defenseShots?:number; regrownParts?:number; regrownMass?:number; biomassSpent?:number; screenAbsorbed?:number; tacticalSwitches?:number; passiveRepaired?:number; burstRepaired?:number; regenWorkSpent?:number; regenRecharged?:number; meleeHits?:number; meleeHullDamage?:number; meleeShieldDamage?:number;
    };
    contactCache: Map<string, {tick:number; contacts:Contact[]}>;
    impactPairs: Map<string, number>;
    cachedSpatial: Map<string, Ship[]>;
    spatialCell?: number; spatialLarge?: Ship[];
    bounds?: OperationBounds;
    breachQueue?: {source?:string;owner:string;x:number;y:number;energy:number;radius:number}[];
    tileCount?: number;
}
export interface FleetEntry {blueprint:Blueprint;count:number;}
export interface ScenarioConfig {
    visibility?:VisibilityMode;
    mode: keyof typeof import('./operation-packs').OPERATION_PACKS | 'secondnature' | 'firsthunger' | 'nervecut' | 'sporegarden' | 'tutorial' | 'duel' | 'damage' | 'skirmish' | 'grand' | 'nebula' | 'collision' | 'convoy' | 'relay' | 'siege' | 'scale' | 'station' | 'ramming' | 'bombing' | 'metropolis' | 'reactors' | 'broadside' | 'trench' | 'strike' | 'shapes' | 'carrier' | 'halo' | 'alienfleet' | 'reactorrun' | 'salvage' | 'endless' | 'custom';
    seed: number;
    blue?: FleetEntry[];
    red?: FleetEntry[];
    terrain?: boolean;
}
export interface OwnShipView {
    regeneration?:RegenerationStatus;
    tactical?:TacticalPlan; growth?:GrowthStatus; support?:SupportStatus;
    combat?:CombatTelemetry; push?:{wreck:string;goal:Vec;phase:string;force:number;plannedSpeed?:number;runway?:number;flightTime?:number;miss?:number};
    flight?:FlightStatus; sortie?:{carrierRoot:string;bayId:number;serial:number;home:string};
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
    siege?:SiegeStatus;
    visibility?:VisibilityMode; chart?:NavigationChart;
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
    flightMode?:FlightMode;
    mission?: Mission;
    power?: Power;
    target?: string;
    focus?: 'center' | 'engines' | 'weapons' | 'reactors' | 'brain';
    targetPolicy?: TargetPolicy;
    memory?: unknown;
    trace?: string;
}
