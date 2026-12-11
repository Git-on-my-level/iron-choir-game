/** Source-authored designs. Imports from the catalog are types only, so the pack
 * can supply the catalog without reading it during module initialization. */
import type {HullDefinition, PartDefinition, WeaponDefinition} from './content';
import type {HullId, PartKind, UtilityKind, WeaponKind} from './types';

type Mount = Omit<PartDefinition,'label'|'output'|'color'>;
/** Keep the physical socket and its firing profile together under one ID. */
export function battery(mount:Mount, profile:WeaponDefinition) {
    const part:PartDefinition = {...mount, label:profile.label, color:profile.color, output:0};
    return {part, profile};
}
export const DRIFT_BATTERIES = {
    choir: battery({hp:41,mass:8,demand:39}, {
        label:'Choir rack', color:'#ffd37b',
        description:'Three guided rockets spread out and turn back onto a fresh track. Each can be intercepted. Long reload between volleys.',
        range:1030,speed:245,damage:47,cooldown:5.8,arc:2.45,penetration:0,
        shieldFactor:.82,armorFactor:.74,splash:12,splashShare:.2,turnRate:1.6,
        guided:true,interceptable:true,pattern:{count:3,spacing:.26,jitter:.02},premium:.16
    }),
    bell: battery({hp:76,mass:17,demand:96}, {
        label:'Bell mortar', color:'#ff916f',
        description:'Hold a powered track for 0.8 s to launch one explosive shell. Slow flight rewards a steady target. Point defense can stop it.',
        range:885,speed:325,damage:198,cooldown:4.8,arc:1.15,penetration:0,
        shieldFactor:.54,armorFactor:.98,splash:48,splashShare:.56,turnRate:0,
        interceptable:true,windup:.8,premium:.19
    }),
    staticfan: battery({hp:34,mass:4,demand:58}, {
        label:'Static fan', color:'#acbcff',
        description:'Four short-range bolts suppress struck shield sectors. Quick follow-up shots, high power draw and little bite against armor.',
        range:360,speed:760,damage:8,cooldown:.92,arc:2.65,penetration:0,
        shieldFactor:2.25,armorFactor:.17,splash:0,turnRate:0,damageType:'energy',
        shieldDisruption:1.25,pattern:{count:4,spacing:.075,jitter:.012},reachCurve:'fan',premium:.11
    })
} satisfies Partial<Record<WeaponKind,ReturnType<typeof battery>>>;

/** Only hardware that can be installed by ordinary interior placement. Decks,
 * grapples and service ports have separate stock or surface constraints. */
export const PACKAGE_PARTS = ['scanner','relay','firecontrol','heatsink','capacitor','repair'] as const satisfies readonly PartKind[];
type PackagePart = typeof PACKAGE_PARTS[number];
interface ModulePackage {
    label:string; description:string; cost:number;
    modules:readonly [PackagePart,PackagePart];
}
export const MODULE_PACKAGES = {
    lookout:{
        label:'Lookout suite',cost:540,modules:['scanner','relay'],
        description:'One deep scanner and one relay share the utility budget. A long link carries earned reports even if the fragile scanner falls.'
    },
    sentinel:{
        label:'Sentinel suite',cost:880,modules:['firecontrol','heatsink'],
        description:'One fire-control computer and one heat exchanger. Fit close defense to use the cooling. Each helps only its own power island.'
    },
    ballast:{
        label:'Ballast suite',cost:490,modules:['capacitor','repair'],
        description:'One extra capacitor and one repair fabricator. Finite stores buy time under fire. A charged bank adds a breach hazard.'
    }
} as const satisfies Partial<Record<UtilityKind,ModulePackage>>;
export type ModulePackageId = keyof typeof MODULE_PACKAGES;
export function isModulePackage(id:UtilityKind):id is ModulePackageId {
    return Object.prototype.hasOwnProperty.call(MODULE_PACKAGES,id);
}

export const DRIFT_HULLS = {
    petrel:{
        name:'Petrel',tag:'RELAY SCOUT',nx:25,ny:17,bays:2,engine:4,guns:2,cost:920,shape:'crescent',
        description:'Scout ahead and relay sightings. The light crescent carries a jammer but no shields.',
        defaults:{weapon:'choir',utility:'lookout',defense:'jammer',doctrine:'picket',engine:1.65,armor:.7,tileStyle:'truss',reactorType:'fusion'}
    },
    sundog:{
        name:'Sundog',tag:'SALVO CORVETTE',nx:31,ny:21,bays:3,engine:5,guns:4,cost:1850,shape:'fork',
        description:'Cross the flank and fire salvos from twin booms. Losing a spar cuts the salvo.',
        defaults:{weapon:'choir',utility:'ballast',doctrine:'crossfire',engine:1.5,armor:.85,armorMaterial:'ceramic',reactorType:'pulse',reactor:1.6}
    },
    cairn:{
        name:'Cairn',tag:'BREACH MONITOR',nx:35,ny:19,bays:4,engine:4,guns:4,cost:3900,
        description:'Brace behind an armored prow to charge the mortars. A turn exposes the thin stern.',
        defaults:{weapon:'bell',utility:'ballast',doctrine:'siege',armorLayout:'prow',armorLayers:2,armor:1.4,tileStyle:'bulkheads',reactorType:'fusion'}
    },
    chime:{
        name:'Chime',tag:'SCREEN CUTTER',nx:33,ny:29,bays:3,engine:5,guns:4,cost:2950,shape:'ring',
        description:'Screen a ward with cooled defense posts. Spread static fire covers several bearings but struggles to break armor.',
        defaults:{weapon:'staticfan',utility:'sentinel',defense:'pd',doctrine:'picket',batteryLayout:'distributed',engine:1.5,reactorType:'fusion'}
    },
    fulmar:{
        name:'Fulmar',tag:'SHIELD HARRIER',nx:21,ny:11,bays:2,engine:3,guns:2,cost:690,
        description:'Rush a shield sector, then let heavier allies finish. A light frame leaves little margin on the way out.',
        defaults:{weapon:'staticfan',utility:'lookout',doctrine:'interceptor',engine:1.85,armor:.65,armorMaterial:'ceramic',tileStyle:'truss',reactorType:'fusion'}
    },
    mooring:{
        name:'Mooring',tag:'BROADSIDE FRIGATE',nx:45,ny:33,bays:5,engine:6,guns:4,cost:19500,cell:14,shape:'diamond',
        drive:{thrust:2,turn:2.2,demand:1.55,mass:1.4},
        description:'Turn to expose a bank of three mortars. The hollow frame leaves fragile links between banks.',
        defaults:{weapon:'bell',utility:'sentinel',doctrine:'broadside',batteryLayout:'broadside',reactorType:'fusion',engine:1.4,armorLayout:'citadel',armorMaterial:'ablative'}
    }
} satisfies Partial<Record<HullId,HullDefinition>>;
