const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const path=require('path'),fs=require('fs');const S=(process.env.SHOT_DIR||path.join(__dirname,'..','screenshots'))+'/';fs.mkdirSync(S,{recursive:true});
const ONLY = process.argv[2] ? process.argv[2].split(',').map(Number) : null;
function boundary(cells){ // cells: [[r,c]...] -> list of loops in grid coords
  const E=new Map(), key=(a,b)=>a+','+b;
  const add=(x1,y1,x2,y2)=>{const rk=key(x2+':'+y2,x1+':'+y1); if(E.has(rk)){E.delete(rk);} else E.set(key(x1+':'+y1,x2+':'+y2),[x1,y1,x2,y2]);};
  for(const [r,c] of cells){add(c,r,c+1,r);add(c+1,r,c+1,r+1);add(c+1,r+1,c,r+1);add(c,r+1,c,r);}
  const out=new Map(); for(const e of E.values()){const k=e[0]+':'+e[1]; (out.get(k)||out.set(k,[]).get(k)).push(e);}
  const loops=[]; const used=new Set();
  for(const e0 of E.values()){ const id=e0.join(','); if(used.has(id))continue; const loop=[]; let e=e0;
    while(e && !used.has(e.join(','))){ used.add(e.join(',')); loop.push([e[0],e[1]]); const nxt=(out.get(e[2]+':'+e[3])||[]).find(n=>!used.has(n.join(','))); e=nxt; }
    loops.push(loop); }
  return loops;
}
function densify(pts){const o=[];for(let i=0;i<pts.length-1;i++){const [x1,y1]=pts[i],[x2,y2]=pts[i+1];const n=Math.max(1,Math.ceil(Math.hypot(x2-x1,y2-y1)/9));for(let k=0;k<n;k++)o.push([x1+(x2-x1)*k/n,y1+(y2-y1)*k/n]);}o.push(pts[pts.length-1]);return o;}
(async()=>{
  const b=await chromium.launch({...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{}),args:['--no-sandbox']});
  const pg=await b.newPage({viewport:{width:1280,height:720}});
  const errs=[]; pg.on('pageerror',e=>errs.push('PAGEERR '+e.message)); pg.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
  await pg.goto('file://'+path.resolve(__dirname,'..','index.html')); await pg.waitForTimeout(500);
  await pg.screenshot({path:S+'menu.png'});
  const nLevels=await pg.evaluate(()=>__chronicle.LEVELS.length); console.log('levels loaded:',nLevels);
  const rect=await pg.evaluate(()=>{const r=document.getElementById('game').getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}});
  const toClient=(x,y)=>[rect.l+x*rect.w/960, rect.t+y*rect.h/540];
  const results=[];
  for(let li=0; li<nLevels; li++){
    const id=li+1; if(ONLY && !ONLY.includes(id)) continue;
    await pg.evaluate(i=>__chronicle.startLevel(i,true),li); await pg.waitForTimeout(700);
    await pg.screenshot({path:S+`L${id}_start.png`});
    const info=await pg.evaluate(()=>{const L=__chronicle.G.level;return {name:L.name,stations:__chronicle.G.ent.stations.map(s=>({id:s.id,x:s.x,y:s.y||480,map:s.map,ordered:!!s.ordered,targets:s.targets.map(t=>({letter:t.letter,cells:t.cells}))})),guard:!!L.guardian,portal:L.portal,width:L.width}});
    let ok=true; const log=[];
    for(const st of info.stations){
      await pg.evaluate(s=>{const g=__chronicle.G,p=g.player;g.timeLeft=999;g.ink=100;p.invuln=999;p.x=s.x-13;p.y=s.y-44;p.vx=0;p.vy=0;g.cam.x=Math.max(0,Math.min(g.level.width-960,s.x-340));},st);
      await pg.waitForTimeout(350);
      await pg.keyboard.press('KeyE'); await pg.waitForTimeout(250);
      let state=await pg.evaluate(()=>__chronicle.G.state);
      if(state!=='puzzle'){ ok=false; log.push(`${st.id}: could not open puzzle (state ${state})`); continue; }
      if(st.id===info.stations[0].id) await pg.screenshot({path:S+`L${id}_puzzle.png`});
      for(const T of st.targets){
        const loops=boundary(T.cells); let path=[];
        loops.forEach((lp,i)=>{ const pts=lp.map(([x,y])=>[200+x*40,124+y*40]); pts.push(pts[0]); if(i===0)path=path.concat(pts); else {path.push(pts[0]);path=path.concat(pts.slice(1)); path.push(loops[0][0]?[200+loops[0][0][0]*40,124+loops[0][0][1]*40]:pts[0]);} });
        const dp=densify(path);
        let [cx,cy]=toClient(...dp[0]); await pg.mouse.move(cx,cy); await pg.mouse.down();
        for(const q of dp.slice(1)){ [cx,cy]=toClient(...q); await pg.mouse.move(cx,cy); }
        await pg.mouse.up(); await pg.waitForTimeout(250);
        const solved=await pg.evaluate(l=>{const P=__chronicle.getPuzzle();return P?!!P.st.solvedLetters[l]:true},T.letter);
        if(!solved){ const msg=await pg.evaluate(()=>{const P=__chronicle.getPuzzle();return P?P.message:'(closed)'}); ok=false; log.push(`${st.id}/${T.letter}: NOT sealed -> ${msg}`); await pg.screenshot({path:S+`L${id}_${st.id}_${T.letter}_fail.png`}); await pg.waitForTimeout(1200);} 
      }
      await pg.waitForFunction(()=>__chronicle.G.state==='playing'||__chronicle.getPuzzle()===null,{timeout:8000}).catch(()=>{});
      await pg.waitForTimeout(600);
      const sv=await pg.evaluate(id=>__chronicle.G.ent.stations.find(s=>s.id===id).solved,st.id);
      if(!sv){ ok=false; log.push(`${st.id}: not solved`); await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); }
    }
    if(info.guard){
      await pg.evaluate(()=>{const g=__chronicle.G,p=g.player;p.x=5900;p.y=430;p.vx=p.vy=0;p.invuln=999;g.cam.x=5640;});
      for(let k=0;k<3;k++){
        await pg.waitForFunction(()=>{const g=__chronicle.G.ent.guard;return g&&(g.state==='stun'||g.dead)},{timeout:30000}).catch(()=>log.push('guardian never stunned'));
        await pg.evaluate(()=>{const g=__chronicle.G.ent.guard,p=__chronicle.G.player;g.t=Math.max(g.t,2);p.x=g.x-13;p.y=g.y-g.h/2-70;p.vy=250;p.vx=0;p.invuln=999;});
        await pg.waitForTimeout(500);
        log.push('guardian hp '+await pg.evaluate(()=>__chronicle.G.ent.guard.hp));
      }
      await pg.screenshot({path:S+`L${id}_guardian.png`});
      const dead=await pg.evaluate(()=>__chronicle.G.ent.guard.dead); if(!dead){ok=false;log.push('guardian not dead');}
    }
    // mid-level screenshot
    await pg.evaluate(w=>{const g=__chronicle.G,p=g.player;g.timeLeft=999;g.cam.x=Math.floor(w*0.45);},info.width);
    await pg.waitForTimeout(300); await pg.screenshot({path:S+`L${id}_mid.png`});
    // reach portal
    await pg.evaluate(po=>{const g=__chronicle.G,p=g.player;g.ink=100;p.invuln=999;p.x=po.x-13;p.y=po.y-44;p.vx=p.vy=0;},info.portal);
    await pg.waitForFunction(()=>__chronicle.G.state==='finishing',{timeout:4000}).then(async()=>{await pg.waitForTimeout(900);await pg.screenshot({path:S+`L${id}_finish.png`});}).catch(()=>{ok=false;log.push('portal did not trigger finish');});
    await pg.waitForFunction(()=>['complete','victory'].includes(__chronicle.G.state),{timeout:6000}).catch(()=>{ok=false;log.push('no complete screen')});
    const fin=await pg.evaluate(()=>({state:__chronicle.G.state,save:JSON.parse(localStorage.getItem('chroniclePlanimeterSave')||'{}')}));
    await pg.screenshot({path:S+`L${id}_done.png`});
    console.log(`L${id} ${info.name}: ${ok?'PASS':'FAIL'} state=${fin.state} unlocked=${fin.save.unlocked} rating=${(fin.save.levels[id]||{}).stars} pct=${(fin.save.levels[id]||{}).pct}`, log.join(' | '));
    results.push(ok);
  }
  // level select screenshot
  await pg.evaluate(()=>__chronicle.setState('levels')); await pg.waitForTimeout(400); await pg.screenshot({path:S+'levelselect.png'});
  console.log('ERRORS',JSON.stringify(errs));
  await b.close(); process.exit(results.every(Boolean)?0:1);
})();
