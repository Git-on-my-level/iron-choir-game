# Canonical TypeScript Contracts

## Status and intent

**Status:** Illustrative v0 contract design, not production code.

These interfaces make the design concrete enough for parallel implementation and critique. They should remain:

- transport-neutral,
- JSON-serializable at boundaries,
- versioned,
- deterministic where used by the simulation,
- explicit about authority and observation scope,
- free of renderer, DOM, model-vendor, and MCP dependencies.

MCP, UI, networking, replay, and captain runtimes should adapt to these contracts rather than become the contracts.

## Contract layers

```text
world truth and simulation components
        ↓ observation projection
ObservationSnapshot
        ↓ authorized actor
Intent / TacticalSetpoint / PermissionCommand
        ↓ validation and arbitration
AcceptedCommand
        ↓ captain/planner/controller
ControlSetpoints
        ↓ simulation
World events and next state
```

## Common primitives

```ts
export type Brand<T, Name extends string> = T & {
  readonly __brand: Name;
};

export type Tick = Brand<number, "Tick">;
export type Seconds = Brand<number, "Seconds">;
export type Meters = Brand<number, "Meters">;
export type MetersPerSecond = Brand<number, "MetersPerSecond">;
export type Radians = Brand<number, "Radians">;
export type Watts = Brand<number, "Watts">;
export type Joules = Brand<number, "Joules">;
export type Kilograms = Brand<number, "Kilograms">;
export type Ratio01 = Brand<number, "Ratio01">;
export type Confidence01 = Brand<number, "Confidence01">;
export type Priority = Brand<number, "Priority">;

export type EntityId = Brand<string, "EntityId">;
export type ShipId = Brand<string, "ShipId">;
export type ComponentId = Brand<string, "ComponentId">;
export type ActorId = Brand<string, "ActorId">;
export type IntentId = Brand<string, "IntentId">;
export type GrantId = Brand<string, "GrantId">;
export type LeaseId = Brand<string, "LeaseId">;
export type TrackId = Brand<string, "TrackId">;
export type EventId = Brand<string, "EventId">;
export type SimulationId = Brand<string, "SimulationId">;
export type BlueprintId = Brand<string, "BlueprintId">;
export type DoctrineId = Brand<string, "DoctrineId">;

export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

export interface Pose2 {
  readonly position: Vec2;
  readonly rotation: Radians;
}

export interface Kinematics2 {
  readonly pose: Pose2;
  readonly linearVelocity: Vec2;
  readonly angularVelocity: number;
}

export interface TickRange {
  readonly startInclusive: Tick;
  readonly endExclusive?: Tick;
}

export interface VersionedEnvelope<T> {
  readonly schema: string;
  readonly schemaVersion: number;
  readonly payload: T;
}
```

### Boundary rule

Branded numeric values are compile-time aids. Validation at every untrusted boundary must still reject NaN, infinity, invalid ranges, malformed IDs, oversized collections, and unsupported schema versions.

## Entity selection

Commands and grants need both fixed and dynamic subject sets.

```ts
export type EntitySelector =
  | {
      readonly kind: "ids";
      readonly entityIds: readonly EntityId[];
    }
  | {
      readonly kind: "group";
      readonly groupId: EntityId;
      readonly membership: "snapshot" | "dynamic";
    }
  | {
      readonly kind: "descendants-of";
      readonly rootId: EntityId;
      readonly relation: "formation" | "delegation" | "ownership";
    }
  | {
      readonly kind: "capability-query";
      readonly ownerId?: EntityId;
      readonly withinRegionId?: EntityId;
      readonly requirements: readonly CapabilityRequirement[];
      readonly membership: "snapshot" | "dynamic";
    };

export interface CapabilityRequirement {
  readonly capability: CapabilityKind;
  readonly comparison: ">=" | ">" | "<=" | "<";
  readonly value: number;
}
```

Dynamic selectors should be explicit and visible in previews. Their resolved membership is recorded whenever a command materially acts.

## Capabilities

Capabilities are normalized query surfaces derived from physical state. They are not authoritative state enums.

```ts
export type CapabilityKind =
  | "forward-thrust"
  | "reverse-thrust"
  | "lateral-thrust"
  | "rotation-positive"
  | "rotation-negative"
  | "power-generation"
  | "power-storage"
  | "power-delivery"
  | "shield-forward"
  | "shield-aft"
  | "shield-port"
  | "shield-starboard"
  | "weapon-short-range"
  | "weapon-long-range"
  | "weapon-anti-missile"
  | "weapon-anti-armor"
  | "sensor-passive"
  | "sensor-active"
  | "communication"
  | "targeting"
  | "structural-cohesion";

export interface CapabilityValue {
  readonly kind: CapabilityKind;
  readonly current: number;
  readonly nominal: number;
  readonly unit: string;
  readonly confidence?: Confidence01;
  readonly causes?: readonly CausalReference[];
}

export interface CausalReference {
  readonly entityId?: EntityId;
  readonly componentId?: ComponentId;
  readonly eventId?: EventId;
  readonly relation:
    | "provides"
    | "limits"
    | "disconnects"
    | "damaged-by"
    | "depends-on";
}
```

A UI may derive `immobile` from available thrust and current context. A captain may instead derive `unable-to-intercept`. Neither becomes a world-state flag.

## Actors

```ts
export type ActorBackend =
  | "human"
  | "stock-policy"
  | "typescript-captain"
  | "built-in-agent"
  | "external-agent"
  | "remote-player"
  | "test-harness";

export interface ActorDescriptor {
  readonly actorId: ActorId;
  readonly displayName: string;
  readonly backend: ActorBackend;
  readonly ownerActorId?: ActorId;
  readonly sessionId?: string;
  readonly metadata?: Readonly<Record<string, string>>;
}
```

An actor descriptor says what is connected. It does not grant any authority.

## Command channels

```ts
export type CommandChannel =
  | "mission"
  | "movement"
  | "engagement"
  | "targeting"
  | "weapons"
  | "power"
  | "sensors"
  | "formation"
  | "delegation"
  | "design"
  | "economy";

export type GrantMode = "advisory" | "shared" | "exclusive";

export type CommandAction =
  | "observe"
  | "propose-intent"
  | "issue-intent"
  | "cancel-intent"
  | "issue-setpoint"
  | "delegate"
  | "revoke-delegation"
  | "edit-doctrine"
  | "run-simulation"
  | "edit-blueprint"
  | "spend-resource";
```

## Observation permissions

Authority to command and authority to observe are independent.

```ts
export type ObservationField =
  | "own-identity"
  | "kinematics"
  | "capabilities"
  | "component-detail"
  | "power-detail"
  | "current-intents"
  | "permission-graph"
  | "friendly-tracks"
  | "hostile-tracks"
  | "battle-events"
  | "economy"
  | "blueprints"
  | "doctrines";

export interface ObservationGrant {
  readonly subjects: EntitySelector;
  readonly fields: readonly ObservationField[];
  readonly maximumDetail:
    | "strategic"
    | "tactical"
    | "ship"
    | "component";
  readonly allowedIntelSources?: readonly EntityId[];
  readonly permitTruthObserverData?: boolean;
  readonly historyWindowTicks?: number;
}
```

`permitTruthObserverData` must be false for normal captains and competitive actors. It exists for debugging, authorized replays, and scenario tooling.

## Permission grants

```ts
export interface PermissionGrant {
  readonly grantId: GrantId;
  readonly issuerActorId: ActorId;
  readonly granteeActorId: ActorId;
  readonly subjects: EntitySelector;
  readonly channels: readonly CommandChannel[];
  readonly actions: readonly CommandAction[];
  readonly observation: ObservationGrant;
  readonly mode: GrantMode;
  readonly priorityCeiling: Priority;
  readonly mayDelegate: boolean;
  readonly delegationDepthRemaining: number;
  readonly startsAt: Tick;
  readonly expiresAt?: Tick;
  readonly revocableBy: readonly ActorId[];
  readonly parentGrantId?: GrantId;
  readonly constraints?: readonly GrantConstraint[];
}

export type GrantConstraint =
  | {
      readonly kind: "region";
      readonly regionId: EntityId;
    }
  | {
      readonly kind: "objective";
      readonly objectiveId: EntityId;
    }
  | {
      readonly kind: "maximum-risk";
      readonly value: Ratio01;
    }
  | {
      readonly kind: "cannot-spend-ammunition-type";
      readonly ammunitionTypeId: string;
    }
  | {
      readonly kind: "requires-approval-above-impact";
      readonly impact: "low" | "medium" | "high";
    };
```

### Permission invariants

A delegated child grant must be a subset of the parent in every dimension:

- subject set,
- observations,
- channels,
- actions,
- priority ceiling,
- duration,
- constraints,
- delegation depth.

Delegation cannot create information or authority the parent does not possess.

## Control leases

```ts
export interface ControlLease {
  readonly leaseId: LeaseId;
  readonly holderActorId: ActorId;
  readonly subjects: EntitySelector;
  readonly channels: readonly CommandChannel[];
  readonly priority: Priority;
  readonly startsAt: Tick;
  readonly expiresAt?: Tick;
  readonly releaseCondition:
    | { readonly kind: "explicit" }
    | { readonly kind: "inactivity"; readonly ticks: number }
    | { readonly kind: "intent-complete"; readonly intentId: IntentId }
    | { readonly kind: "end-of-battle" };
  readonly provenance: CommandProvenance;
}
```

Manual control normally creates a short high-priority lease rather than deleting the persistent mission.

## Fog-of-war tracks

Tracks are observation objects, not enemy entities exposed by another name.

```ts
export type TrackDisposition =
  | "friendly"
  | "hostile"
  | "neutral"
  | "unknown";

export interface UncertaintyEllipse {
  readonly center: Vec2;
  readonly majorAxisMeters: Meters;
  readonly minorAxisMeters: Meters;
  readonly rotation: Radians;
}

export interface TrackClassificationCandidate {
  readonly classId: string;
  readonly probability: Ratio01;
}

export interface ObservedCapabilityEstimate {
  readonly capability: CapabilityKind;
  readonly minimum?: number;
  readonly expected?: number;
  readonly maximum?: number;
  readonly confidence: Confidence01;
}

export interface TrackObservation {
  readonly trackId: TrackId;
  readonly disposition: TrackDisposition;
  readonly lastObservedAt: Tick;
  readonly positionEstimate: UncertaintyEllipse;
  readonly velocityEstimate?: Vec2;
  readonly confidence: Confidence01;
  readonly classification: readonly TrackClassificationCandidate[];
  readonly observedCapabilities: readonly ObservedCapabilityEstimate[];
  readonly sourceEntityIds: readonly EntityId[];
  readonly sourceKinds: readonly (
    | "local-sensor"
    | "shared-track"
    | "inference"
    | "scenario-intel"
    | "unknown"
  )[];
  readonly suspectedDeception: Ratio01;
}
```

Track IDs may merge, split, or become stale. Commands targeting a track need a policy for loss, merge, and re-identification.

## Observation snapshots

```ts
export interface ObservationSnapshot {
  readonly simulationId: SimulationId;
  readonly tick: Tick;
  readonly observerActorId: ActorId;
  readonly ownEntities: readonly ObservedEntity[];
  readonly tracks: readonly TrackObservation[];
  readonly objectives: readonly ObservedObjective[];
  readonly regions: readonly ObservedRegion[];
  readonly currentIntents: readonly ObservedIntent[];
  readonly activeLeases: readonly ObservedLease[];
  readonly recentEvents: readonly ObservedEvent[];
  readonly grantedActions: readonly GrantedActionSummary[];
}

export interface ObservedEntity {
  readonly entityId: EntityId;
  readonly kind: "ship" | "detached-section" | "station" | "projectile-group";
  readonly kinematics?: Kinematics2;
  readonly capabilities?: readonly CapabilityValue[];
  readonly ship?: ShipObservation;
  readonly currentIntentIds?: readonly IntentId[];
}

export interface ShipObservation {
  readonly shipId: ShipId;
  readonly blueprintId?: BlueprintId;
  readonly mass?: Kilograms;
  readonly availablePower?: Watts;
  readonly requestedPower?: Watts;
  readonly components?: readonly ComponentObservation[];
  readonly weaponArcs?: readonly WeaponArcObservation[];
  readonly shieldArcs?: readonly ShieldArcObservation[];
}

export interface ComponentObservation {
  readonly componentId: ComponentId;
  readonly moduleTypeId?: string;
  readonly integrityRatio?: Ratio01;
  readonly powered?: boolean;
  readonly connected?: boolean;
  readonly localPosition?: Vec2;
}

export interface WeaponArcObservation {
  readonly mountId: ComponentId;
  readonly bearingCenter: Radians;
  readonly arcWidth: Radians;
  readonly minimumRange: Meters;
  readonly maximumRange: Meters;
  readonly readiness: Ratio01;
}

export interface ShieldArcObservation {
  readonly emitterId: ComponentId;
  readonly bearingCenter: Radians;
  readonly arcWidth: Radians;
  readonly currentCapacity: Joules;
  readonly maximumCapacity: Joules;
}

export interface ObservedObjective {
  readonly objectiveId: EntityId;
  readonly description: string;
  readonly progress?: Ratio01;
}

export interface ObservedRegion {
  readonly regionId: EntityId;
  readonly polygon: readonly Vec2[];
  readonly knownEffects: readonly string[];
}

export interface ObservedIntent {
  readonly intentId: IntentId;
  readonly issuerActorId: ActorId;
  readonly summary: string;
  readonly status: IntentStatus;
  readonly subjects: EntitySelector;
  readonly channels: readonly CommandChannel[];
}

export interface ObservedLease {
  readonly leaseId: LeaseId;
  readonly holderActorId: ActorId;
  readonly channels: readonly CommandChannel[];
  readonly subjects: EntitySelector;
  readonly expiresAt?: Tick;
}

export interface ObservedEvent {
  readonly eventId: EventId;
  readonly tick: Tick;
  readonly kind: string;
  readonly importance: number;
  readonly summary: string;
  readonly entityIds: readonly EntityId[];
  readonly observationReferences?: readonly ObservationReference[];
}

export interface GrantedActionSummary {
  readonly subjects: EntitySelector;
  readonly channels: readonly CommandChannel[];
  readonly actions: readonly CommandAction[];
  readonly priorityCeiling: Priority;
}
```

## Intent goals

The first goal catalog should remain deliberately small and composable.

```ts
export type IntentGoal =
  | MoveToRegionGoal
  | HoldRegionGoal
  | MaintainRelationGoal
  | InterposeGoal
  | InterceptGoal
  | EngageGoal
  | AffectCapabilityGoal
  | BreakContactGoal
  | ScoutGoal
  | MaintainTrackGoal
  | RelayGoal
  | JamGoal;

export interface MoveToRegionGoal {
  readonly kind: "move-to-region";
  readonly regionId: EntityId;
  readonly arrival:
    | "enter"
    | "center"
    | "occupy-distributed"
    | "pass-through";
}

export interface HoldRegionGoal {
  readonly kind: "hold-region";
  readonly regionId: EntityId;
  readonly oppositionPolicy: "avoid" | "contest" | "deny";
}

export interface MaintainRelationGoal {
  readonly kind: "maintain-relation";
  readonly reference: EntityReference;
  readonly relation:
    | "follow"
    | "escort"
    | "orbit-clockwise"
    | "orbit-counterclockwise"
    | "maintain-bearing"
    | "maintain-distance";
  readonly preferredDistance?: Meters;
  readonly distanceBand?: readonly [Meters, Meters];
  readonly preferredBearing?: Radians;
}

export interface InterposeGoal {
  readonly kind: "interpose";
  readonly protected: EntityReference;
  readonly threats: TrackSelector;
  readonly screenRadius: Meters;
}

export interface InterceptGoal {
  readonly kind: "intercept";
  readonly target: EntityReference;
  readonly interceptBefore?: Tick;
  readonly destinationToProtect?: EntityReference;
}

export interface EngageGoal {
  readonly kind: "engage";
  readonly target: EntityReference | TrackSelector;
  readonly effect: "harass" | "suppress" | "destroy-if-practical";
}

export interface AffectCapabilityGoal {
  readonly kind: "affect-capability";
  readonly target: EntityReference | TrackSelector;
  readonly capability: CapabilityKind;
  readonly desiredEffect: "degrade" | "disable" | "prevent-use";
}

export interface BreakContactGoal {
  readonly kind: "break-contact";
  readonly anchor?: EntityReference;
  readonly minimumSeparation?: Meters;
}

export interface ScoutGoal {
  readonly kind: "scout";
  readonly regionId: EntityId;
  readonly desiredClassificationConfidence?: Confidence01;
}

export interface MaintainTrackGoal {
  readonly kind: "maintain-track";
  readonly targets: TrackSelector;
  readonly minimumConfidence: Confidence01;
}

export interface RelayGoal {
  readonly kind: "relay";
  readonly networkA: EntitySelector;
  readonly networkB: EntitySelector;
}

export interface JamGoal {
  readonly kind: "jam";
  readonly target: EntityReference | TrackSelector | { readonly regionId: EntityId };
  readonly effect: "detection" | "classification" | "communication" | "targeting";
}

export type EntityReference =
  | { readonly kind: "entity"; readonly entityId: EntityId }
  | { readonly kind: "track"; readonly trackId: TrackId }
  | { readonly kind: "objective"; readonly objectiveId: EntityId }
  | { readonly kind: "group"; readonly groupId: EntityId };

export type TrackSelector =
  | { readonly kind: "track-ids"; readonly trackIds: readonly TrackId[] }
  | {
      readonly kind: "track-query";
      readonly dispositions?: readonly TrackDisposition[];
      readonly classificationIds?: readonly string[];
      readonly withinRegionId?: EntityId;
      readonly minimumConfidence?: Confidence01;
    };
```

## Constraints and preferences

```ts
export type IntentConstraint =
  | {
      readonly kind: "remain-within-distance";
      readonly reference: EntityReference;
      readonly maximum: Meters;
    }
  | {
      readonly kind: "avoid-region";
      readonly regionId: EntityId;
    }
  | {
      readonly kind: "remain-in-region";
      readonly regionId: EntityId;
    }
  | {
      readonly kind: "preserve-capability";
      readonly capability: CapabilityKind;
      readonly minimumFractionOfNominal: Ratio01;
    }
  | {
      readonly kind: "reserve-power";
      readonly minimumFraction: Ratio01;
    }
  | {
      readonly kind: "do-not-pursue-beyond";
      readonly reference: EntityReference;
      readonly maximum: Meters;
    }
  | {
      readonly kind: "minimum-track-confidence";
      readonly value: Confidence01;
    }
  | {
      readonly kind: "maximum-friendly-fire-risk";
      readonly value: Ratio01;
    }
  | {
      readonly kind: "deadline";
      readonly tick: Tick;
    };

export type PreferenceKind =
  | "minimize-risk"
  | "minimize-time"
  | "preserve-formation"
  | "preserve-subjects"
  | "preserve-ammunition"
  | "favor-frontal-armor"
  | "favor-rear-attack"
  | "favor-target-opportunity"
  | "favor-sensor-silence";

export interface WeightedPreference {
  readonly kind: PreferenceKind;
  readonly weight: number;
  readonly reference?: EntityReference;
}

export interface RiskBudget {
  readonly shipLossTolerance: Ratio01;
  readonly localThreatTolerance: Ratio01;
  readonly missionFailureTolerance: Ratio01;
  readonly ammunitionExpenditureTolerance: Ratio01;
}
```

## Intent lifecycle

```ts
export type IntentStatus =
  | "proposed"
  | "active"
  | "suspended"
  | "completed"
  | "failed"
  | "cancelled"
  | "expired";

export type CompletionCondition =
  | { readonly kind: "goal-satisfied" }
  | { readonly kind: "until-cancelled" }
  | { readonly kind: "tick"; readonly tick: Tick }
  | { readonly kind: "objective-state"; readonly objectiveId: EntityId; readonly state: string };

export type FailurePolicy =
  | "report-and-hold"
  | "report-and-fallback"
  | "retry-until-expiry"
  | "request-guidance";

export interface Intent {
  readonly intentId: IntentId;
  readonly issuerActorId: ActorId;
  readonly subjects: EntitySelector;
  readonly channels: readonly CommandChannel[];
  readonly goal: IntentGoal;
  readonly hardConstraints: readonly IntentConstraint[];
  readonly preferences: readonly WeightedPreference[];
  readonly risk: RiskBudget;
  readonly priority: Priority;
  readonly startsAt: Tick;
  readonly completion: CompletionCondition;
  readonly failurePolicy: FailurePolicy;
  readonly fallbackIntentId?: IntentId;
  readonly provenance: CommandProvenance;
}
```

## Tactical setpoints

These are precise, usually short-lived commands used by manual control and captain execution.

```ts
export interface TacticalSetpoint {
  readonly issuerActorId: ActorId;
  readonly subjects: EntitySelector;
  readonly priority: Priority;
  readonly validFor: TickRange;
  readonly movement?: MovementSetpoint;
  readonly targeting?: TargetingSetpoint;
  readonly power?: PowerSetpoint;
  readonly weapons?: WeaponsSetpoint;
  readonly sensors?: SensorSetpoint;
  readonly provenance: CommandProvenance;
}

export type MovementSetpoint =
  | {
      readonly kind: "desired-pose";
      readonly pose: Pose2;
      readonly arrivalSpeed?: MetersPerSecond;
    }
  | {
      readonly kind: "desired-velocity-and-facing";
      readonly velocity: Vec2;
      readonly facing: Radians;
    }
  | {
      readonly kind: "desired-acceleration-and-torque";
      readonly acceleration: Vec2;
      readonly angularAcceleration: number;
    };

export interface TargetingSetpoint {
  readonly primaryTarget?: EntityReference;
  readonly targetCapability?: CapabilityKind;
  readonly aimRegionId?: EntityId;
}

export interface PowerSetpoint {
  readonly posture?:
    | "balanced"
    | "engines"
    | "defense"
    | "weapons"
    | "sensors"
    | "escape";
  readonly priorities?: readonly PowerPriority[];
  readonly reserveFraction?: Ratio01;
  readonly permitOverdrive?: boolean;
}

export interface PowerPriority {
  readonly system: "engines" | "shields" | "weapons" | "sensors" | "communications";
  readonly weight: number;
  readonly minimumFraction?: Ratio01;
  readonly maximumFraction?: Ratio01;
}

export interface WeaponsSetpoint {
  readonly firePolicy: "hold" | "defensive" | "conserve" | "fire-at-will" | "maximum";
  readonly permittedWeaponFamilies?: readonly string[];
  readonly reserveFractionByAmmunition?: Readonly<Record<string, Ratio01>>;
}

export interface SensorSetpoint {
  readonly emissions: "passive" | "limited-active" | "active";
  readonly trackPriorities?: readonly TrackId[];
  readonly communicationPolicy?: "silent" | "receive-only" | "normal" | "relay-priority";
}
```

## Command provenance

```ts
export interface CommandProvenance {
  readonly source:
    | "ui"
    | "voice"
    | "text"
    | "captain"
    | "built-in-agent"
    | "external-agent"
    | "network-player"
    | "scenario"
    | "test";
  readonly originalText?: string;
  readonly parentIntentId?: IntentId;
  readonly parentCommandId?: string;
  readonly delegationPath?: readonly GrantId[];
  readonly interpretationVersion?: string;
  readonly clientRequestId?: string;
}
```

## Command envelope and validation

```ts
export type CommandPayload =
  | { readonly kind: "issue-intent"; readonly intent: Intent }
  | { readonly kind: "cancel-intent"; readonly intentId: IntentId }
  | { readonly kind: "issue-setpoint"; readonly setpoint: TacticalSetpoint }
  | { readonly kind: "create-grant"; readonly grant: PermissionGrant }
  | { readonly kind: "revoke-grant"; readonly grantId: GrantId }
  | { readonly kind: "acquire-lease"; readonly lease: ControlLease }
  | { readonly kind: "release-lease"; readonly leaseId: LeaseId };

export interface CommandEnvelope {
  readonly commandId: string;
  readonly simulationId: SimulationId;
  readonly submittedAtTick?: Tick;
  readonly actorId: ActorId;
  readonly expectedSchemaVersion: number;
  readonly payload: CommandPayload;
  readonly dryRun?: boolean;
}

export type CommandRejectionCode =
  | "schema-invalid"
  | "unknown-actor"
  | "not-authorized"
  | "priority-exceeds-grant"
  | "exclusive-lease-conflict"
  | "subject-out-of-scope"
  | "observation-reference-not-visible"
  | "stale-track"
  | "invalid-delegation"
  | "simulation-not-accepting-commands"
  | "rate-limited"
  | "duplicate-request"
  | "unsupported-command";

export type CommandResult =
  | {
      readonly accepted: true;
      readonly commandId: string;
      readonly effectiveTick: Tick;
      readonly resolvedSubjects: readonly EntityId[];
      readonly preview?: CommandPreview;
    }
  | {
      readonly accepted: false;
      readonly commandId: string;
      readonly code: CommandRejectionCode;
      readonly message: string;
      readonly conflictingLeaseId?: LeaseId;
      readonly permittedAlternatives?: readonly string[];
      readonly preview?: CommandPreview;
    };

export interface CommandPreview {
  readonly summary: string;
  readonly subjects: readonly EntityId[];
  readonly channels: readonly CommandChannel[];
  readonly estimatedImpact: "low" | "medium" | "high";
  readonly ambiguities: readonly string[];
  readonly conflicts: readonly string[];
}
```

`dryRun` must execute the same resolution and permission checks as commit without mutating the simulation.

## Captain contract

A captain consumes an authorized observation plus active intents and emits bounded proposals or tactical setpoints.

```ts
export interface CaptainContext {
  readonly actor: ActorDescriptor;
  readonly tick: Tick;
  readonly observation: ObservationSnapshot;
  readonly assignedIntentIds: readonly IntentId[];
  readonly doctrine: CaptainDoctrine;
  readonly executionBudget: CaptainExecutionBudget;
  readonly deterministicRandom: DeterministicRandom;
}

export interface CaptainExecutionBudget {
  readonly maximumCpuMicros: number;
  readonly maximumMemoryBytes: number;
  readonly maximumCommands: number;
  readonly maximumLogBytes: number;
}

export interface DeterministicRandom {
  nextFloat(): number;
  nextIntExclusive(maximum: number): number;
}

export interface CaptainDoctrine {
  readonly doctrineId: DoctrineId;
  readonly version: number;
  readonly preferredEngagementRange?: Meters;
  readonly formationDiscipline: Ratio01;
  readonly aggression: Ratio01;
  readonly selfPreservation: Ratio01;
  readonly opportunism: Ratio01;
  readonly targetWeights: Readonly<Record<string, number>>;
  readonly capabilityTargetWeights: Partial<Record<CapabilityKind, number>>;
  readonly powerPolicies: readonly DoctrinePowerPolicy[];
  readonly emergencyRules: readonly DoctrineEmergencyRule[];
  readonly metadata?: Readonly<Record<string, string | number | boolean>>;
}

export interface DoctrinePowerPolicy {
  readonly when: DoctrinePredicate;
  readonly setpoint: PowerSetpoint;
}

export interface DoctrineEmergencyRule {
  readonly when: DoctrinePredicate;
  readonly action:
    | { readonly kind: "propose-break-contact" }
    | { readonly kind: "change-power"; readonly setpoint: PowerSetpoint }
    | { readonly kind: "request-guidance"; readonly message: string };
}

export type DoctrinePredicate =
  | {
      readonly kind: "capability-below";
      readonly capability: CapabilityKind;
      readonly fractionOfNominal: Ratio01;
    }
  | {
      readonly kind: "local-threat-above";
      readonly value: Ratio01;
    }
  | {
      readonly kind: "track-class-present";
      readonly classificationId: string;
      readonly minimumConfidence: Confidence01;
    }
  | {
      readonly kind: "isolated-from-support";
      readonly distance: Meters;
    }
  | {
      readonly kind: "all";
      readonly predicates: readonly DoctrinePredicate[];
    }
  | {
      readonly kind: "any";
      readonly predicates: readonly DoctrinePredicate[];
    }
  | {
      readonly kind: "not";
      readonly predicate: DoctrinePredicate;
    };

export interface CaptainDecision {
  readonly tacticalSetpoints: readonly TacticalSetpoint[];
  readonly intentProposals: readonly IntentProposal[];
  readonly messages: readonly CaptainMessage[];
  readonly trace: CaptainDecisionTrace;
}

export interface IntentProposal {
  readonly intent: Intent;
  readonly rationaleSummary: string;
  readonly confidence: Confidence01;
}

export interface CaptainMessage {
  readonly severity: "info" | "warning" | "request";
  readonly code: string;
  readonly text: string;
  readonly entityIds?: readonly EntityId[];
}

export interface CaptainDecisionTrace {
  readonly chosenActionSummary: string;
  readonly evaluatedOptions: readonly EvaluatedOption[];
  readonly bindingConstraints: readonly string[];
  readonly observationReferences: readonly ObservationReference[];
}

export interface EvaluatedOption {
  readonly key: string;
  readonly score: number;
  readonly selected: boolean;
  readonly reasonFactors: Readonly<Record<string, number>>;
}

export interface ObservationReference {
  readonly kind: "entity" | "track" | "event" | "intent";
  readonly id: string;
}

export interface Captain {
  decide(context: CaptainContext): CaptainDecision;
}
```

Decision traces are game telemetry. They should contain bounded factors and references, not hidden model chain-of-thought.

## Ship physical snapshots

The authoritative simulation may use compact data-oriented storage. These are debug/save/observation shapes, not a mandate for internal object graphs.

```ts
export interface ShipPhysicalSnapshot {
  readonly shipId: ShipId;
  readonly blueprintId: BlueprintId;
  readonly rootSectionId: ComponentId;
  readonly sections: readonly HullSectionSnapshot[];
  readonly structuralLinks: readonly StructuralLinkSnapshot[];
  readonly modules: readonly ModuleSnapshot[];
  readonly powerLinks: readonly PowerLinkSnapshot[];
  readonly connectedComponents: readonly ConnectedShipComponentSnapshot[];
  readonly capabilities: readonly CapabilityValue[];
}

export interface HullSectionSnapshot {
  readonly componentId: ComponentId;
  readonly localPosition: Vec2;
  readonly localRotation: Radians;
  readonly mass: Kilograms;
  readonly integrity: Joules;
  readonly maximumIntegrity: Joules;
  readonly armor?: ArmorSnapshot;
}

export interface ArmorSnapshot {
  readonly materialId: string;
  readonly thicknessMeters: number;
  readonly integrity: Joules;
  readonly maximumIntegrity: Joules;
}

export interface StructuralLinkSnapshot {
  readonly linkId: ComponentId;
  readonly sectionA: ComponentId;
  readonly sectionB: ComponentId;
  readonly integrity: Joules;
  readonly maximumIntegrity: Joules;
}

export interface ModuleSnapshot {
  readonly componentId: ComponentId;
  readonly moduleTypeId: string;
  readonly attachedSectionIds: readonly ComponentId[];
  readonly integrity: Joules;
  readonly maximumIntegrity: Joules;
  readonly enabled: boolean;
  readonly powerRequest: Watts;
  readonly powerDelivered: Watts;
  readonly runtimeState: Readonly<Record<string, number | string | boolean>>;
}

export interface PowerLinkSnapshot {
  readonly linkId: ComponentId;
  readonly nodeA: ComponentId;
  readonly nodeB: ComponentId;
  readonly capacity: Watts;
  readonly delivered: Watts;
  readonly integrity: Joules;
}

export interface ConnectedShipComponentSnapshot {
  readonly componentEntityId: EntityId;
  readonly sectionIds: readonly ComponentId[];
  readonly mass: Kilograms;
  readonly centerOfMassLocal: Vec2;
  readonly hasCommandAuthority: boolean;
  readonly availablePower: Watts;
  readonly capabilities: readonly CapabilityValue[];
}
```

## Simulation events

Events support replay, UI, after-action analysis, and external-agent incremental observation.

```ts
export type SimulationEvent =
  | DamageEvent
  | ComponentFailureEvent
  | StructuralSplitEvent
  | PowerEvent
  | TrackEvent
  | CommunicationEvent
  | IntentEvent
  | PermissionEvent
  | ControlEvent
  | ObjectiveEvent;

export interface EventBase {
  readonly eventId: EventId;
  readonly simulationId: SimulationId;
  readonly tick: Tick;
  readonly visibility: EventVisibility;
}

export interface EventVisibility {
  readonly truthOnly: boolean;
  readonly observableByEntityIds?: readonly EntityId[];
  readonly minimumDetectionConfidence?: Confidence01;
}

export interface DamageEvent extends EventBase {
  readonly kind: "damage";
  readonly sourceEntityId?: EntityId;
  readonly targetEntityId: EntityId;
  readonly componentId: ComponentId;
  readonly energy: Joules;
  readonly damageType: string;
}

export interface ComponentFailureEvent extends EventBase {
  readonly kind: "component-failure";
  readonly entityId: EntityId;
  readonly componentId: ComponentId;
  readonly lostCapabilities: readonly CapabilityKind[];
  readonly causeEventIds: readonly EventId[];
}

export interface StructuralSplitEvent extends EventBase {
  readonly kind: "structural-split";
  readonly originalEntityId: EntityId;
  readonly resultingEntityIds: readonly EntityId[];
  readonly severedLinkIds: readonly ComponentId[];
}

export interface PowerEvent extends EventBase {
  readonly kind: "power";
  readonly entityId: EntityId;
  readonly subtype: "shortage" | "bus-severed" | "overload" | "restored";
  readonly affectedComponentIds: readonly ComponentId[];
  readonly deliveredChange: Watts;
}

export interface TrackEvent extends EventBase {
  readonly kind: "track";
  readonly observerNetworkId: EntityId;
  readonly subtype: "created" | "updated" | "lost" | "merged" | "split" | "reclassified";
  readonly trackIds: readonly TrackId[];
}

export interface CommunicationEvent extends EventBase {
  readonly kind: "communication";
  readonly subtype: "linked" | "isolated" | "degraded" | "restored";
  readonly entityIds: readonly EntityId[];
}

export interface IntentEvent extends EventBase {
  readonly kind: "intent";
  readonly subtype: "proposed" | "accepted" | "suspended" | "resumed" | "completed" | "failed" | "cancelled";
  readonly intentId: IntentId;
  readonly actorId: ActorId;
  readonly reasonCode?: string;
}

export interface PermissionEvent extends EventBase {
  readonly kind: "permission";
  readonly subtype: "granted" | "revoked" | "expired" | "denied";
  readonly grantId?: GrantId;
  readonly actorId: ActorId;
  readonly reasonCode?: string;
}

export interface ControlEvent extends EventBase {
  readonly kind: "control";
  readonly subtype: "lease-acquired" | "lease-released" | "command-rejected" | "arbitrated";
  readonly actorId: ActorId;
  readonly entityIds: readonly EntityId[];
  readonly channels: readonly CommandChannel[];
  readonly leaseId?: LeaseId;
}

export interface ObjectiveEvent extends EventBase {
  readonly kind: "objective";
  readonly objectiveId: EntityId;
  readonly subtype: "activated" | "progress" | "completed" | "failed";
  readonly progress?: Ratio01;
}
```

## External-agent service boundary

The internal service should be usable without MCP.

```ts
export interface AgentGameService {
  getObservation(request: GetObservationRequest): Promise<ObservationSnapshot>;
  getEvents(request: GetEventsRequest): Promise<readonly ObservedEvent[]>;
  previewCommand(command: CommandEnvelope): Promise<CommandResult>;
  submitCommand(command: CommandEnvelope): Promise<CommandResult>;
  runSimulation(request: RunSimulationRequest): Promise<SimulationRunSummary>;
  compareRuns(request: CompareRunsRequest): Promise<SimulationComparison>;
}

export interface GetObservationRequest {
  readonly simulationId: SimulationId;
  readonly actorId: ActorId;
  readonly detail: "strategic" | "tactical" | "ship" | "component";
  readonly subjects?: EntitySelector;
}

export interface GetEventsRequest {
  readonly simulationId: SimulationId;
  readonly actorId: ActorId;
  readonly afterEventId?: EventId;
  readonly limit: number;
  readonly importanceAtLeast?: number;
}

export interface RunSimulationRequest {
  readonly scenarioId: string;
  readonly seed: string;
  readonly blueprints: readonly BlueprintId[];
  readonly doctrines: readonly DoctrineId[];
  readonly maximumTicks: number;
  readonly eventDetail: "summary" | "normal" | "diagnostic";
}

export interface SimulationRunSummary {
  readonly simulationId: SimulationId;
  readonly outcome: string;
  readonly durationTicks: number;
  readonly objectiveResults: Readonly<Record<string, number | boolean | string>>;
  readonly fleetMetrics: Readonly<Record<string, number>>;
  readonly failureClusters: readonly FailureCluster[];
}

export interface FailureCluster {
  readonly key: string;
  readonly count: number;
  readonly description: string;
  readonly representativeEventIds: readonly EventId[];
}

export interface CompareRunsRequest {
  readonly simulationIds: readonly SimulationId[];
  readonly metricKeys: readonly string[];
}

export interface SimulationComparison {
  readonly metrics: Readonly<Record<string, readonly number[]>>;
  readonly significantDifferences: readonly string[];
}
```

MCP resources and tools should be thin wrappers over this service with compact schemas and player-readable descriptions.

## Example: spoken fleet order

Player says:

> Blue Wing, screen the carrier within two kilometers and do not chase. Focus bombers and incoming missiles.

Interpreter output, abbreviated:

```ts
const intent: Intent = {
  intentId: "intent:blue-screen-19" as IntentId,
  issuerActorId: "actor:player" as ActorId,
  subjects: {
    kind: "group",
    groupId: "group:blue-wing" as EntityId,
    membership: "dynamic",
  },
  channels: ["mission", "movement", "engagement", "targeting"],
  goal: {
    kind: "interpose",
    protected: {
      kind: "group",
      groupId: "group:carrier-a" as EntityId,
    },
    threats: {
      kind: "track-query",
      dispositions: ["hostile"],
      classificationIds: ["bomber", "missile"],
      minimumConfidence: 0.35 as Confidence01,
    },
    screenRadius: 2_000 as Meters,
  },
  hardConstraints: [
    {
      kind: "do-not-pursue-beyond",
      reference: {
        kind: "group",
        groupId: "group:carrier-a" as EntityId,
      },
      maximum: 2_000 as Meters,
    },
  ],
  preferences: [
    { kind: "preserve-formation", weight: 0.6 },
    { kind: "minimize-risk", weight: 0.4 },
  ],
  risk: {
    shipLossTolerance: 0.25 as Ratio01,
    localThreatTolerance: 0.6 as Ratio01,
    missionFailureTolerance: 0.1 as Ratio01,
    ammunitionExpenditureTolerance: 0.8 as Ratio01,
  },
  priority: 80 as Priority,
  startsAt: 4_200 as Tick,
  completion: { kind: "until-cancelled" },
  failurePolicy: "request-guidance",
  provenance: {
    source: "voice",
    originalText:
      "Blue Wing, screen the carrier within two kilometers and do not chase. Focus bombers and incoming missiles.",
  },
};
```

The preview should display resolved current subjects and ambiguities before commit when required.

## Example: flexible delegation

The player gives one agent movement authority and another targeting authority over the same wing.

```ts
const movementGrant: PermissionGrant = {
  grantId: "grant:kite-movement" as GrantId,
  issuerActorId: "actor:player" as ActorId,
  granteeActorId: "actor:kite" as ActorId,
  subjects: {
    kind: "group",
    groupId: "group:blue-wing" as EntityId,
    membership: "dynamic",
  },
  channels: ["movement", "formation"],
  actions: ["observe", "propose-intent", "issue-intent", "issue-setpoint"],
  observation: {
    subjects: {
      kind: "group",
      groupId: "group:blue-wing" as EntityId,
      membership: "dynamic",
    },
    fields: [
      "kinematics",
      "capabilities",
      "current-intents",
      "friendly-tracks",
      "hostile-tracks",
      "battle-events",
    ],
    maximumDetail: "tactical",
  },
  mode: "shared",
  priorityCeiling: 60 as Priority,
  mayDelegate: false,
  delegationDepthRemaining: 0,
  startsAt: 4_200 as Tick,
  revocableBy: ["actor:player" as ActorId],
};

const targetingGrant: PermissionGrant = {
  ...movementGrant,
  grantId: "grant:lark-targeting" as GrantId,
  granteeActorId: "actor:lark" as ActorId,
  channels: ["targeting", "weapons"],
};
```

Neither grant implies fictional rank. Together they create a temporary command organization.

## Example: manual possession handoff

```ts
const playerLease: ControlLease = {
  leaseId: "lease:player-resolute-44" as LeaseId,
  holderActorId: "actor:player" as ActorId,
  subjects: {
    kind: "ids",
    entityIds: ["ship:resolute" as EntityId],
  },
  channels: ["movement", "power", "targeting"],
  priority: 100 as Priority,
  startsAt: 8_400 as Tick,
  releaseCondition: {
    kind: "inactivity",
    ticks: 180,
  },
  provenance: {
    source: "ui",
  },
};
```

The existing mission remains active but its conflicting channels are suspended for this subject. When the lease ends, the captain replans from the new physical state.

## Determinism rules

Contracts alone do not guarantee determinism. The authoritative implementation should define:

- command ordering at the same tick,
- stable entity iteration order,
- deterministic random streams and seeds,
- numeric precision/rounding policy,
- versioned content and formulas,
- captain runtime version and budget behavior,
- event ordering,
- timeout behavior,
- handling of invalid outputs,
- cross-platform determinism boundary.

Live third-party model responses should never be required to replay authoritative combat. Their accepted structured commands can be recorded as inputs.

## Schema evolution rules

1. Every persisted/networked envelope carries a schema and version.
2. Additive optional fields are preferred.
3. Removed or semantically changed fields require explicit migration.
4. Save games and replays record simulation/content versions.
5. Captain SDK compatibility is version-negotiated.
6. MCP adapters expose supported capabilities rather than assuming one client version.
7. Unknown enum values at an untrusted boundary are rejected or mapped through an explicit forward-compatibility policy.

## Open contract questions

These require prototypes before being frozen:

- whether intent goals form a tagged union or a smaller relational algebra,
- whether selectors may contain arbitrary predicates or only validated query templates,
- whether actors receive snapshots, event streams, or both at each decision cadence,
- exact command-channel boundaries,
- how a target track survives merge/split/re-identification,
- whether captain decisions return setpoints directly or requests to a planner,
- component-detail representation across radically different factions,
- how detached ship components inherit identity, mission, permissions, and observations,
- which metrics are authoritative enough for tournament APIs.
