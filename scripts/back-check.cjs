// Back, tested as a fabricator uses it (founder 2026-12-27): every question of every flow must come
// back one page at a time, and a reload must keep the question and the sizes.
// Run: npm run build && npx next start -p 3123, then: node scripts/back-check.cjs
// walk each flow forward, then press Back page by page: every page must come back in reverse, one at a time
const { chromium, devices } = require('playwright'); const U='http://localhost:3123';
(async()=>{const b=await chromium.launch(); let bad=0;
 const w=(p,t=260)=>p.waitForTimeout(t);
 const where=async p=>{ if(await p.getByText('Cancel',{exact:true}).count()){const h=(await p.locator('h1').first().innerText()).trim();const s=await p.locator('text=/^\\d of \\d$/').allInnerTexts();const h2=await p.locator('h2').allInnerTexts();return h+(h2.length?' ['+h2[0]+(s[0]?' '+s[0]:'')+']':'');} const t=await p.locator('body').innerText(); return /Pipes to buy/.test(t)?'RESULT':/This job/.test(t)?'JOB':/Kya banana hai/.test(t)?'HOME':'?'+t.slice(0,60).replace(/\n/g,' ');};
 const next=async(p,pref)=>{ const nx=p.locator('.btn-primary').first(); if(await nx.count()&&await nx.isEnabled()){await nx.click();return;} const c=p.locator('button.chip');const t=await c.allInnerTexts();let k=t.findIndex(x=>pref.some(r=>r.test(x)));await c.nth(k<0?0:k).click();};
 const run=async(name,type,pref,opt={})=>{const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1});const p=await c.newPage();p.setDefaultTimeout(6000);p.on('dialog',d=>d.accept());p.on('pageerror',e=>console.log(name,'ERR',e.message));
  try{ await p.goto(U);await w(p,800);
   for(let round=0;round<(opt.rounds||1);round++){
    if(round){await p.locator('button',{hasText:/^Window$/}).or(p.getByLabel('Add Window')).first().click();}
    else await p.locator('button',{hasText:new RegExp(`^${type}$`)}).first().click();
    await w(p,400); const seen=[await where(p)];
    for(let i=0;i<20;i++){ if(await p.getByLabel('Width').count()&&!/Door ka naap kya/.test(seen.at(-1))){break;} await next(p,pref);await w(p,330);const h=await where(p);if(h!==seen.at(-1))seen.push(h);}
    if(opt.fill&&round<opt.rounds-1){await p.getByLabel('Width').first().fill('5');await p.getByLabel('Height').first().fill('4');await w(p);await p.locator('.btn-primary').first().click();await w(p,600);continue;}
    if(opt.reload){await p.getByLabel('Width').first().fill('5.5');await w(p);await p.reload();await w(p,900);console.log(name,'after reload at',await where(p),'| typed:',await p.getByLabel('Width').first().inputValue().catch(()=>null));}
    const back=[]; for(let i=0;i<seen.length+1;i++){ if(opt.header){const x=p.getByLabel('Back');if(await x.count())await x.first().click();else break;} else await p.goBack({waitUntil:'commit'}).catch(()=>{}); await w(p,330); back.push(await where(p)); if(/HOME|JOB/.test(back.at(-1)))break;}
    const want=seen.slice(0,-1).reverse(); const ok=want.every((x,i)=>back[i]===x)&&/HOME|JOB/.test(back[want.length]||''); if(!ok)bad++;
    console.log((ok?'ok   ':'BAD  ')+name+(ok?` (${seen.length} pages)`:'\n   forward: '+seen.join(' > ')+'\n   back   : '+back.join(' > ')));
   }}catch(e){bad++;console.log('FAIL',name,e.message.split('\n')[0]);} await c.close();};
 const W3=[/3-track|3 Track/i,/2 glass \+ 1 mesh/i,/Full sliding/i], G3=[/3-track|3 Track/i,/3 glass/i,/Full sliding/i];
 const jobs=[['normal','Window',[/Normal 18/,...W3]],['normal ←','Window',[/Normal 18/,...W3],{header:1}],['domal','Window',[/Domal 27/,...W3]],['domal ←','Window',[/Domal 27/,...W3],{header:1}],['domal 3 glass','Window',[/Domal 27/,...G3]],['euro','Window',[/Euro 27/,...W3]],['gulf 30','Window',[/Gulf 30/,...W3]],['z combo','Window',[/Casement Z/,/Fixed \+ Open/]],['z fixed','Window',[/Casement Z/,/Fully Fixed/]],['door','Door',[/zz/]],['door z','Door',[/Z-Section/]],['partition','Partition',[/With a door/]],['second window','Window',[/Domal 27/,...W3],{rounds:2,fill:1}],['reload','Window',[/Domal 27/,...W3],{reload:1}]];
 await Promise.all([0,1,2,3].map(async k=>{for(let i=k;i<jobs.length;i+=4)await run(...jobs[i]);}));
 console.log('bad:',bad);await b.close();process.exit(bad?1:0);})();
