/** Geometry derived from surviving cells. No ship-class collision bonuses. */
import { Ship, Vec } from './types';
import { CELL, rotate } from './math';
import {materialCandidates,localBounds,localPolygon,worldPart} from './material';
import {tilePolygon, tileWidth, tileHeight} from './tiles';
const cross = (o: Vec, a: Vec, b: Vec) => (a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x);
export function convexHull(points: Vec[]): Vec[] {
    const p = points.sort((a,b)=>a.x-b.x || a.y-b.y).filter((v,i,a)=>!i || v.x!==a[i-1].x || v.y!==a[i-1].y);
    if (p.length<3) return p;
    const lo:Vec[]=[], hi:Vec[]=[];
    for(const v of p){while(lo.length>1 && cross(lo[lo.length-2],lo[lo.length-1],v)<=0)lo.pop();lo.push(v);}
    for(let i=p.length-1;i>=0;i--){const v=p[i];while(hi.length>1 && cross(hi[hi.length-2],hi[hi.length-1],v)<=0)hi.pop();hi.push(v);}
    lo.pop();hi.pop();return lo.concat(hi);
}
export function rebuildHull(s: Ship): void {
    const points:Vec[]=[];
    let inertia=0;
    for(const p of s.parts){if(p.hp<=0)continue;
        inertia+=p.mass*(p.x*p.x+p.y*p.y+(tileWidth(p)**2+tileHeight(p)**2)/12);
        // Mixed plates contribute their actual outer shape; no re-expansion into fine cells.
        points.push(...tilePolygon(p));
    }
    s.materialRevision=(s.materialRevision||0)+1;
    s.collisionHull=convexHull(points);s.inertia=Math.max(1,inertia);
}
const hullCache=new WeakMap<Ship,{revision:number;x:number;y:number;angle:number;hull:Vec[]}>();
export function worldHull(s:Ship):Vec[]{
 const revision=s.materialRevision??s.revision,c=hullCache.get(s);
 if(c&&c.revision===revision&&c.x===s.x&&c.y===s.y&&c.angle===s.angle)return c.hull;
 const hull=s.collisionHull.map(p=>{const v=rotate(p.x,p.y,s.angle);return{x:s.x+v.x,y:s.y+v.y};});
 hullCache.set(s,{revision,x:s.x,y:s.y,angle:s.angle,hull});return hull;
}
export interface Manifold {normal:Vec;depth:number;point:Vec;}
function projection(p:Vec[],n:Vec):[number,number]{let lo=Infinity,hi=-Infinity;for(const v of p){const d=v.x*n.x+v.y*n.y;lo=Math.min(lo,d);hi=Math.max(hi,d);}return[lo,hi];}
/** Convex SAT with the contact located in the intersection, not at either body's origin. */
export function polygonContact(a:Vec[],b:Vec[]):Manifold|undefined {
    if(a.length<3||b.length<3)return;
    let depth=Infinity, normal={x:1,y:0};
    for(const poly of [a,b])for(let i=0;i<poly.length;i++){
        const p=poly[i],q=poly[(i+1)%poly.length],len=Math.hypot(q.x-p.x,q.y-p.y);
        if(len<1e-8)continue;const n={x:-(q.y-p.y)/len,y:(q.x-p.x)/len};
        const [al,ah]=projection(a,n),[bl,bh]=projection(b,n);
        if(ah<=bl || bh<=al)return;
        const left=ah-bl,right=bh-al,overlap=Math.min(left,right);
        if(overlap<depth){depth=overlap;normal=left<right?n:{x:-n.x,y:-n.y};}
    }
    // Clip A by B (both CCW from the monotone hull) to get a stable contact patch.
    let patch=a.slice();
    for(let i=0;i<b.length&&patch.length;i++){
        const p=b[i],q=b[(i+1)%b.length],input=patch;patch=[];
        for(let j=0;j<input.length;j++){
            const x=input[j],y=input[(j+1)%input.length],dx=cross(p,q,x),dy=cross(p,q,y);
            if(dx>=-1e-7)patch.push(x);
            if((dx>=0)!==(dy>=0)){const t=dx/(dx-dy);patch.push({x:x.x+(y.x-x.x)*t,y:x.y+(y.y-x.y)*t});}
        }
    }
    if(!patch.length)return;
    // Mean of extreme tangent coordinates avoids vertex-density bias along flat bows.
    const tangent={x:-normal.y,y:normal.x};
    const [nl,nh]=projection(patch,normal),[tl,th]=projection(patch,tangent);
    const n=(nl+nh)*.5,t=(tl+th)*.5;
    return{normal,depth,point:{x:normal.x*n+tangent.x*t,y:normal.y*n+tangent.y*t}};
}
export function projectedRadius(s:Ship,n:Vec,angle=s.angle):number {
    const local=rotate(n.x,n.y,-angle);
    let r=0;for(const v of s.collisionHull)r=Math.max(r,Math.abs(v.x*local.x+v.y*local.y));return r;
}

/** SAT against actual material. Convex broadphase never fills hangars or navigation channels. */
export function materialPolygonContact(wall:Ship,polygon:Vec[]):Manifold|undefined {
 const local=localPolygon(wall,polygon);if(!local.length)return;
 let best:Manifold|undefined;
 for(const part of materialCandidates(wall,localBounds(local))){
  const contact=polygonContact(tilePolygon(part),local);
  if(contact&&(!best||contact.depth>best.depth))best=contact;
 }
 if(!best)return;
 const n=rotate(best.normal.x,best.normal.y,wall.angle),p=rotate(best.point.x,best.point.y,wall.angle);
 return{depth:best.depth,normal:n,point:{x:wall.x+p.x,y:wall.y+p.y}};
}
/** Every hull is a union of surviving plates, regardless of its authored shape/class.
 * Convex SAT rejects candidates only. A destroyed corridor in a formerly solid hull
 * is as real as a purpose-built station gate. */
export function bodyContact(a:Ship,b:Ship):Manifold|undefined {
 const ah=worldHull(a),bh=worldHull(b);if(!polygonContact(ah,bh))return;
 const other=a.parts.length<=b.parts.length?a:b,wall=other===a?b:a;
 const wallHull=wall===a?ah:bh;
 let best:Manifold|undefined;
 for(const part of materialCandidates(other,localBounds(localPolygon(other,wallHull)))){
  const m=materialPolygonContact(wall,worldPart(other,part));
  if(m&&(!best||m.depth>best.depth))best=m;
 }
 if(!best)return;
 return{...best,normal:wall===a?best.normal:{x:-best.normal.x,y:-best.normal.y}};
}
