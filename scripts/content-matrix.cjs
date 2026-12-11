'use strict';
/** Deterministic three-axis covering array. Fast gates cover every pair; release audits
 * can request every triple. Coverage is checked, so expanding a registry cannot silently
 * drop a weapon/module/hull interaction when the dimensions change. */
function contentMatrix(hulls,weapons,utilities,exhaustive=false){
 if(!hulls.length||!weapons.length||!utilities.length)throw Error('Empty content registry');
 const rows=[],seen=new Set(),hw=new Set(),hu=new Set(),wu=new Set();
 const key=(a,b)=>JSON.stringify([a,b]);
 function add(h,w,u){const k=JSON.stringify([h,w,u]);if(seen.has(k))return;seen.add(k);rows.push({hull:h,weapon:w,utility:u});hw.add(key(h,w));hu.add(key(h,u));wu.add(key(w,u));}
 if(exhaustive){for(const h of hulls)for(const w of weapons)for(const u of utilities)add(h,w,u);}
 else{
  hulls.forEach((h,i)=>weapons.forEach((w,j)=>add(h,w,utilities[(i+j)%utilities.length])));
  hulls.forEach((h,i)=>utilities.forEach((u,k)=>{if(!hu.has(key(h,u)))add(h,weapons[(i+k)%weapons.length],u);}));
  weapons.forEach((w,j)=>utilities.forEach((u,k)=>{if(!wu.has(key(w,u)))add(hulls[(j+k)%hulls.length],w,u);}));
 }
 if(hw.size!==hulls.length*weapons.length||hu.size!==hulls.length*utilities.length||wu.size!==weapons.length*utilities.length)throw Error('Incomplete pairwise content coverage');
 return {mode:exhaustive?'exhaustive-triples':'all-pairs',rows,coverage:{hullWeapon:hw.size,hullUtility:hu.size,weaponUtility:wu.size},possibleTriples:hulls.length*weapons.length*utilities.length};
}
module.exports={contentMatrix};
