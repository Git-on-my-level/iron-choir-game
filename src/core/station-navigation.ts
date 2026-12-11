/** Navigation charts are intentionally public, static deployment surveys—not live hostile telemetry. */
import {ChartedStructure, Vec, World, Ship} from './types';
import {dist,rotate,clamp} from './math';
import {tileWidth,tileHeight} from './tiles';

export function surveyStation(s:Ship):ChartedStructure {
    return {id:s.root,name:s.name,x:s.x,y:s.y,angle:s.angle,radius:s.radius,
        walls:s.parts.filter(p=>p.hp>0).map(p=>({x:p.x,y:p.y,width:tileWidth(p),height:tileHeight(p)}))};
}
function rayBox(a:Vec,b:Vec,x:number,y:number,hw:number,hh:number):boolean {
    let lo=0,hi=1;
    for(const [p,v,min,max] of [[a.x,b.x-a.x,x-hw,x+hw],[a.y,b.y-a.y,y-hh,y+hh]]){
        if(Math.abs(v)<1e-8){if(p<min||p>max)return false;continue;}
        let t1=(min-p)/v,t2=(max-p)/v;if(t1>t2)[t1,t2]=[t2,t1];lo=Math.max(lo,t1);hi=Math.min(hi,t2);if(lo>hi)return false;
    }
    return true;
}
export function chartSegmentBlocked(w:World,a:Vec,b:Vec,clearance=0):boolean {
    for(const s of w.chart?.structures||[]){
        const p=rotate(a.x-s.x,a.y-s.y,-s.angle),q=rotate(b.x-s.x,b.y-s.y,-s.angle);
        for(const wall of s.walls){if(rayBox(p,q,wall.x,wall.y,wall.width/2+clearance,wall.height/2+clearance))return true;}
    }
    return false;
}
/** Small visibility-graph route search. Graph edges must have real hull clearance. */
export function chartPath(w:World,start:Vec,goal:Vec,clearance:number):Vec[]|undefined {
    if(!chartSegmentBlocked(w,start,goal,clearance))return [goal];
    const nodes=[start,goal,...(w.chart?.nodes||[])],costs=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),closed=new Set<number>();costs[0]=0;
    for(let k=0;k<nodes.length;k++){
        let u=-1;for(let i=0;i<nodes.length;i++)if(!closed.has(i)&&(u<0||costs[i]<costs[u]))u=i;
        if(u<0||!Number.isFinite(costs[u]))break;if(u===1){const path:Vec[]=[];for(let j=1;j>0;j=prev[j])path.unshift({...nodes[j]});return path;}
        closed.add(u);
        for(let v=1;v<nodes.length;v++){if(closed.has(v))continue;const distance=dist(nodes[u],nodes[v]);if(costs[u]+distance>=costs[v])continue;
            if(chartSegmentBlocked(w,nodes[u],nodes[v],clearance))continue;costs[v]=costs[u]+distance;prev[v]=u;
        }
    }
    return undefined;
}
export function routeWaypoint(w:World,s:Ship,goal:Vec):{point:Vec;routed:boolean;blocked:boolean}{
    if(!w.chart?.structures.length||s.compound||s.cap.anchored)return{point:goal,routed:false,blocked:false};
    const clearance=Math.max(30,s.radius*.92),r=s.chartRoute;
    if(!r||dist(r.goal,goal)>Math.max(200,s.radius*.4)||w.time-r.checked>4){
        const path=chartPath(w,s,goal,clearance);
        s.chartRoute={goal:{...goal},points:path||[],checked:w.time,blocked:!path};
    }
    const route=s.chartRoute!;
    while(route.points.length>1&&dist(s,route.points[0])<Math.max(100,s.radius*.6))route.points.shift();
    if(route.blocked)return{point:{x:s.x,y:s.y},routed:true,blocked:true};
    return{point:route.points[0]||goal,routed:route.points.length>1,blocked:false};
}
/** Local chart material for collision avoidance inside a station's convex envelope. */
export function nearbyChartWalls(w:World,s:Ship,distance:number):{x:number;y:number;radius:number;id:string}[]{
    const out:{x:number;y:number;radius:number;id:string}[]=[];
    for(const st of w.chart?.structures||[]){
        const local=rotate(s.x-st.x,s.y-st.y,-st.angle);
        // A single closest point per wall prevents the outer bounding circle from filling the nave.
        for(let i=0;i<st.walls.length;i++){const wall=st.walls[i];const p={x:clamp(local.x,wall.x-wall.width/2,wall.x+wall.width/2),y:clamp(local.y,wall.y-wall.height/2,wall.y+wall.height/2)};
            if(dist(local,p)>distance)continue;const v=rotate(p.x,p.y,st.angle);out.push({x:st.x+v.x,y:st.y+v.y,radius:5,id:st.id+':'+i});
        }
    }
    return out;
}
