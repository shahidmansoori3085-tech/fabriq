/**
 * Every kind of window, door and partition the app can be asked for (1,300 of them), built and compared
 * across its pages: no piece longer than its window, no panel bigger, every section named and weighed,
 * the hardware list equal to what the engine counts, and a warning never names a size that is not on
 * the list (founder 2026-12-31: "ab badhiya se saari galtiyan dhundhna").
 */
export {};
const m:any={};(globalThis as any).localStorage={getItem:(k:string)=>m[k]??null,setItem:(k:string,v:string)=>{m[k]=String(v)},removeItem:(k:string)=>{delete m[k]}};
(async()=>{
const {registerProfiles,registerStudioSections}=await import("../../lib/studio/store") as any;registerProfiles([]);
const {buildJobItem}=await import("../../lib/engine/quick-item");const {estimate}=await import("../../lib/engine/estimator");const {reviewEstimate}=await import("../../lib/engine/review");
const {feet,toFeet,formatFtInSut}=await import("../../lib/engine/units");const {WINDOW_SYSTEMS,TEMPLATES}=await import("../../lib/studio/templates");const hw=await import("../../lib/hardware");const {jobCost}=await import("../../lib/costing");const {getSection}=await import("../../lib/engine/sections");
const seen=new Map<string,number>();const say=(k:string,ex:string)=>{const n=(seen.get(k)??0)+1;seen.set(k,n);if(n===1)console.error("FAIL",k,"| e.g.",ex)};let n=0;
const run=(type:any,W:number,H:number,meta:any,tag:string)=>{let it:any,l:any;try{it=buildJobItem(1,type,feet(W),feet(H),2,meta);l=estimate([it])}catch(e:any){say("ERR "+e.constructor.name+" "+tag.split("|")[0],tag+` ${W}x${H} `+e.message);return}n++;
 for(const p of l.pieces){if(p.length>Math.max(it.width,it.height)+60000)say("piece longer than window "+tag.split("|")[0]+" "+p.role,`${tag} ${W}x${H} ${toFeet(p.length)}`);const s=getSection(p.sectionId);if(!s||!s.label||/undefined|^$/.test(s.label))say("section without a name "+p.sectionId,tag)}
 for(const g of [...l.glass,...l.mesh.panels,...l.sheet.panels])if(g.width>=it.width||g.height>=it.height)say("panel bigger than window "+tag.split("|")[0],`${tag} ${W}x${H}`);
 const area=(l.glassSqft+l.mesh.sqft+l.sheet.sqft)/(W*H*2);if(area>1.75||area<0.35)say("panel area odd "+tag.split("|")[0],`${tag} ${W}x${H} ratio ${area.toFixed(2)}`);
 const g=hw.hwGroups([it]);const std=hw.standardSet(g[0]);const lines=hw.hwLines(g,()=>std);
 for(const e of l.hardware){const t=lines.find((x:any)=>x.name.toLowerCase().startsWith(e.name.slice(0,5).toLowerCase())||(/Mesh spline/.test(e.name)&&/spline/.test(x.name)));if(!t)say("hardware missing "+e.name,tag);else if(Math.abs(t.total-e.qty)>1)say("hardware differs "+e.name+" "+t.total+" vs "+e.qty,tag)}
 const c=jobCost(l,lines,{pcs:2,sqft:W*H*2},{});for(const u of c.unknown)say("no weight for "+u.id+" "+u.name,tag);
 const r=reviewEstimate([it],l);for(const f of r.findings)if(/large \(/.test(f.message)){const big=l.glass[0]??l.mesh.panels[0]??l.sheet.panels[0];if(!f.message.includes(formatFtInSut(big.width)))say("warning names a glass size that is not on the list "+tag.split("|")[0],f.message+" | list "+formatFtInSut(big.width)+"×"+formatFtInSut(big.height))}
};
const sizes=[[3,3],[4,4],[6,4],[6,6.5],[8,7],[2.5,4]];
for(const w of WINDOW_SYSTEMS as any[]){if(w.kind==="casement")continue;const s:any=(TEMPLATES as any[]).find(t=>t.id===w.id);for(const l of s.layouts)for(const mix of l.mixes){if(l.tracks>3)continue;for(const [W,H] of sizes)for(const fix of ["no","yes"])for(const split of ["half","equal"]){if(split==="equal"&&[...mix].filter(c=>c!=="J").length<3)continue;const meta:any={system:w.engine??`studio:${w.id}`,tracks:String(l.tracks),mix,domalFix:fix,...(fix==="yes"?{domalFixFt:"1.5"}:{}),shutterSplit:split};run("window",W,H,meta,`${w.id}|${l.tracks}${mix} fix:${fix} ${split}`)}}}
for(const zType of ["openable","fixed","combo"])for(const d of ["top","side","both","center"])for(const c of ["1","2","3"])for(const zSize of ["light","heavy"])for(const [W,H] of [[6,5],[8,6]])run("window",W,H,{system:"z_section",zType,zComboDir:d,zSashCount:c,zSize,zFixedFt:"1.5"},`z ${zType}|${d} ${c} ${zSize}`);
for(const c of ["S","SS","SSS","SSSS"])for(const p of ["50","60","75"])for(const ch of ["needed","existing"])run("door",3,7,{palla:p,chokhat:ch,zonemix:c,rails:String(c.length-1)},`door|${c} ${p}`);
for(const c of ["0","1","2","3","4"])run("door",3,7,{system:"z_section",zDoorCenters:c},`zdoor|${c}`);
for(const sys of [undefined,"z_section"])for(const d of ["no","yes"])for(const sh of ["0","2.5"])for(const [W,H] of [[10,8],[14,9],[6,7.5]])run("partition",W,H,{...(sys?{system:sys}:{}),partDoor:d,partBayFt:"2.5",partRowFt:"3.5",partSheetFt:sh},`part ${sys??"sp"}|door ${d} sheet ${sh}`);
if(seen.size)process.exit(1);
console.log(`every kind: ${n} windows, doors and partitions agree on the list, glass, hardware, weights and warnings ✓`);
})();
