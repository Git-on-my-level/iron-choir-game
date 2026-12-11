/** Shared surviving-material candidates. Grid coverage is conservative; polygons are truth. */
import {Part, Ship, Vec} from './types';
import {CELL,rotate} from './math';
import {tileWidth,tileHeight,tilePolygon} from './tiles';
import {Bounds,overlaps} from './spatial';
export function localBounds(points:Vec[]):Bounds {
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 for(const p of points){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}
 return{minX,minY,maxX,maxY};
}
export function partBounds(p:Part):Bounds {return{minX:p.x-tileWidth(p)/2,maxX:p.x+tileWidth(p)/2,minY:p.y-tileHeight(p)/2,maxY:p.y+tileHeight(p)/2};}
export function materialCandidates(s:Ship,b:Bounds):Part[]{
 const unit=s.cellSize||CELL,x0=Math.floor((b.minX+s.offsetX)/unit-.5),x1=Math.ceil((b.maxX+s.offsetX)/unit+.5),y0=Math.floor((b.minY+s.offsetY)/unit-.5),y1=Math.ceil((b.maxY+s.offsetY)/unit+.5);
 if((x1-x0+1)*(y1-y0+1)>s.grid.size*2+8)return s.parts.filter(p=>p.hp>0&&overlaps(partBounds(p),b));
 const parts=new Map<number,Part>();
 for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const p=s.grid.get(`${x},${y}`);if(p&&p.hp>0&&overlaps(partBounds(p),b))parts.set(p.id,p);}
 return [...parts.values()].sort((a,b)=>a.id-b.id);
}
export function localPolygon(s:Ship,points:Vec[]):Vec[]{return points.map(p=>rotate(p.x-s.x,p.y-s.y,-s.angle));}
export function worldPart(s:Ship,p:Part):Vec[]{return tilePolygon(p).map(v=>{const q=rotate(v.x,v.y,s.angle);return{x:s.x+q.x,y:s.y+q.y};});}
/** Nearest actual tissue/plate in a bounded neighborhood; no filled convex court. */
export function nearestMaterialPoint(s:Ship,point:Vec,radius:number):Vec|undefined {
 const local=rotate(point.x-s.x,point.y-s.y,-s.angle);
 let best=Infinity,nearest:Vec|undefined;
 for(const p of materialCandidates(s,{minX:local.x-radius,minY:local.y-radius,maxX:local.x+radius,maxY:local.y+radius})){
  const poly=tilePolygon(p);
  for(let i=0;i<poly.length;i++){
   const a=poly[i],b=poly[(i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y;
   const t=Math.max(0,Math.min(1,((local.x-a.x)*dx+(local.y-a.y)*dy)/Math.max(1e-9,dx*dx+dy*dy))),q={x:a.x+t*dx,y:a.y+t*dy},d=(q.x-local.x)**2+(q.y-local.y)**2;
   if(d<best){best=d;nearest=q;}
  }
 }
 if(!nearest)return;const q=rotate(nearest.x,nearest.y,s.angle);return{x:s.x+q.x,y:s.y+q.y};
}
