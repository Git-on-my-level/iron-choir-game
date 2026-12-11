/** Compile-only extension contract checks; @ts-expect-error is itself checked. */
import {ScenarioConfig,Blueprint,OrderRequest} from '../src/core/types';
import {OperationPackDefinition,MapId} from '../src/core/operation-packs';
const mode:ScenarioConfig['mode']='ebbandrend';
const map:MapId='ebbReach';
// @ts-expect-error unknown map must fail authoring, not a late runtime spawn
const badMap:OperationPackDefinition['map']='misspelled-map';
// @ts-expect-error unknown operation must fail static authoring
const badMode:ScenarioConfig['mode']='misspelled-operation';
// @ts-expect-error invalid utility cannot enter a typed blueprint
const badUtility:Blueprint['utility']='infinite-healing';
// @ts-expect-error channels remain explicit capabilities
const badChannel:NonNullable<OrderRequest['channels']>[number]='all-authority';
void [mode,map,badMap,badMode,badUtility,badChannel];
