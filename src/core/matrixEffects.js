const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
const hexToRgb = value => { const clean=String(value||'#ffffff').replace('#',''); const full=clean.length===3?clean.split('').map(char=>char+char).join(''):clean; const parsed=Number.parseInt(full.slice(0,6),16); return Number.isFinite(parsed)?{red:(parsed>>16)&255,green:(parsed>>8)&255,blue:parsed&255}:{red:255,green:255,blue:255}; };
const hslToRgb = hue => { const h=((Number(hue)%360)+360)%360/60,c=1,x=1-Math.abs((h%2)-1); const v=h<1?[c,x,0]:h<2?[x,c,0]:h<3?[0,c,x]:h<4?[0,x,c]:h<5?[x,0,c]:[c,0,x]; return {red:Math.round(v[0]*255),green:Math.round(v[1]*255),blue:Math.round(v[2]*255)}; };
const mix=(a,b,t)=>Math.round(a+(b-a)*clamp(t,0,1));
export const MATRIX_EFFECT_MODES=Object.freeze(['chase','rainbow','wipe','gradient']);
export function applyMatrixEffect(fixtures,profiles,selectedIds,options={},elapsedSeconds=0){
 if(!Array.isArray(fixtures)||!Array.isArray(profiles)||!Array.isArray(selectedIds))return fixtures;
 const mode=MATRIX_EFFECT_MODES.includes(options.mode)?options.mode:'chase',rate=clamp(options.rate??1,.05,20),phase=((Math.max(0,Number(elapsedSeconds)||0)*rate)%1+1)%1;
 const first=hexToRgb(options.colorA||'#3157ed'),second=hexToRgb(options.colorB||'#ffffff'),selected=new Set(selectedIds.map(String));
 const targets=fixtures.filter(f=>selected.has(String(f.id)));
 const total=targets.reduce((sum,f)=>sum+(profiles.find(p=>p.id===f.profileId)?.segments||[]).reduce((n,s)=>n+s.count,0),0);
 if(!total)return fixtures;
 let global=0;
 return fixtures.map(f=>{
  if(!selected.has(String(f.id)))return f;
  const profile=profiles.find(p=>p.id===f.profileId);if(!profile?.segments?.length)return f;
  const next={...f};
  for(const segment of profile.segments)for(let pixel=0;pixel<segment.count;pixel++){
   const position=total>1?global/(total-1):0,travel=(position-phase+1)%1;let rgb;
   if(mode==='rainbow')rgb=hslToRgb(position*300+phase*360);
   else if(mode==='wipe')rgb=travel<.48?first:{red:0,green:0,blue:0};
   else if(mode==='gradient')rgb={red:mix(first.red,second.red,position),green:mix(first.green,second.green,position),blue:mix(first.blue,second.blue,position)};
   else{const pulse=Math.max(0,1-Math.min(travel,1-travel)/.18);rgb={red:Math.round(first.red*pulse),green:Math.round(first.green*pulse),blue:Math.round(first.blue*pulse)};}
   for(const attribute of Object.keys(segment.attributes||{})){const key='pixel'+(pixel+1)+attribute[0].toUpperCase()+attribute.slice(1);if(['red','green','blue'].includes(attribute))next[key]=rgb[attribute];else if(attribute==='white')next[key]=0;}
   global++;
  }
  return next;
 });
}
