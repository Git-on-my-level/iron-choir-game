/** Captain authoring SDK v0.13. Import types only; runtime access is intentionally absent. */
export type { CaptainContext, CaptainDecision, Contact, Mission, OwnShipView, Power, NavigationStatus, TargetPolicy, ReactorType, ArmorLayout, ArmorMaterial, TileStyle, BatteryLayout, VisibilityMode, NavigationChart, WingKind, FlightMode, FlightStatus, CombatTelemetry, SiegeStatus, TacticalRole, TacticalOption, TacticalPlan, GrowthStatus, RegenerationStatus, SupportStatus } from '../core/types';
export interface CaptainPackage {
    format: 'iron-choir/captain-v1';
    name: string;
    source?: string;
    code: string;
}
