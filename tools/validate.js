const fs=require('fs'),vm=require('vm');
const ctx={window:{}};ctx.window.window=ctx.window;vm.createContext(ctx);
for(const f of ['themes.js','levels3.js','levels6.js','levels9.js']) vm.runInContext(fs.readFileSync(__dirname+'/../'+f,'utf8'),ctx);
const CP=ctx.window.CP, LV=CP.extra.sort((a,b)=>a.id-b.id);
let problems=0; const P=(...a)=>{problems++;console.log('  !!',...a)};
for(const L of LV){
  console.log('Level',L.id,L.name);
  /* ---- puzzle map checks ---- */
  for(const s of L.stations){
    const m=s.map; if(m.length!==9||m.some(r=>r.length!==14)) P(s.id,'bad map size');
    const cells={}; m.forEach((r,i)=>[...r].forEach((c,j)=>{if(c!=='.')(cells[c]=cells[c]||[]).push([i,j])}));
    for(const [a,ca] of Object.entries(cells)) for(const [b,cb] of Object.entries(cells)) if(a<b)
      for(const [r,c] of ca) for(const [r2,c2] of cb) if(Math.abs(r-r2)+Math.abs(c-c2)===1) P(s.id,'letters',a,b,'adjacent');
    // holes: empty cell not connected to border within 4-neighbour flood
    const seen=new Set(),q=[];
    for(let i=0;i<9;i++)for(let j=0;j<14;j++) if((i==0||j==0||i==8||j==13)&&m[i][j]==='.'){q.push([i,j]);seen.add(i*14+j)}
    while(q.length){const [i,j]=q.pop();for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=i+di,b=j+dj;if(a<0||b<0||a>8||b>13||m[a][b]!=='.'||seen.has(a*14+b))continue;seen.add(a*14+b);q.push([a,b])}}
    for(let i=0;i<9;i++)for(let j=0;j<14;j++) if(m[i][j]==='.'&&!seen.has(i*14+j)) P(s.id,'enclosed hole at',i,j);
    s.cellsByLetter=cells;
  }
  /* ---- reachability ---- */
  const nodes=[];
  const add=(n,kind)=>nodes.push({...n,kind});
  L.platforms.forEach(p=>add({x1:p.x,x2:p.x+p.w,t1:p.y,t2:p.y},'plat'));
  (L.hidden||[]).forEach(p=>add({x1:p.x,x2:p.x+p.w,t1:p.y,t2:p.y},'hid'));
  (L.fades||[]).forEach(p=>add({x1:p.x,x2:p.x+p.w,t1:p.y,t2:p.y},'fade'));
  L.movers.forEach(m=>{ if(m.axis==='circle')add({x1:m.cx-m.r-m.w/2,x2:m.cx+m.r+m.w/2,t1:m.cy-m.r-m.h/2,t2:m.cy+m.r-m.h/2},'mover'); else if(m.axis==='x')add({x1:m.min,x2:m.max+m.w,t1:m.y,t2:m.y},'mover'); else add({x1:m.x,x2:m.x+m.w,t1:m.min,t2:m.max},'mover');});
  const startN=nodes.findIndex(n=>L.start.x>=n.x1&&L.start.x<=n.x2&&Math.abs(L.start.y+42-n.t1)<12);
  if(startN<0)P('start not on a platform');
  const single=(a,b)=>{const dx=Math.max(0,b.x1-a.x2,a.x1-b.x2); const topA=(a.t1+a.t2)/2, topB=(b.t1+b.t2)/2; const rise=topA-topB; // >0 b higher
    // use best case of movers' vertical range
    const r=(a.kind==='mover'||b.kind==='mover')?(a.t1-b.t2):rise;
    if(r<=100&&dx<=175) return 1; if(r<=165&&dx<=235-Math.max(0,r-100)) return 2; return 0;};
  const adj=nodes.map(()=>[]), dbl=[];
  nodes.forEach((a,i)=>nodes.forEach((b,j)=>{if(i===j)return;const e=single(a,b);if(e){adj[i].push(j);if(e===2)dbl.push([i,j])}}));
  (L.teleports||[]).forEach(t=>{const f=(pt)=>nodes.findIndex(n=>pt.x>=n.x1&&pt.x<=n.x2&&Math.abs(pt.y-n.t1)<4);const a=f(t.a),b=f(t.b);if(a<0||b<0)P('teleport pad not on platform');else{adj[a].push(b);adj[b].push(a)}});
  const seen=new Set([startN]),st=[startN];while(st.length){const i=st.pop();for(const j of adj[i])if(!seen.has(j)){seen.add(j);st.push(j)}}
  nodes.forEach((n,i)=>{if(!seen.has(i))P('unreachable',n.kind,Math.round(n.x1),'-',Math.round(n.x2),'top',n.t1)});
  // stations / portal / spawn points on reachable platform
  const on=(x,y)=>nodes.findIndex(n=>x>=n.x1&&x<=n.x2&&Math.abs(y-n.t1)<4);
  L.stations.forEach(s=>{const k=on(s.x,s.y||480);if(k<0)P('station',s.id,'not on a platform')});
  if(on(L.portal.x,L.portal.y)<0)P('portal not on platform');
  (L.checkpoints||[]).forEach(c=>{const k=on(c.x,(c.gy||480));if(k<0)P('checkpoint',c.x,'not on a platform')});
  console.log('  doubles:',dbl.length,' nodes:',nodes.length);
}
console.log(problems?('PROBLEMS: '+problems):'ALL OK');
