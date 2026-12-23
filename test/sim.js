const E=require('../engine.js');
function year(rate,st={},skip=()=>false){st={...E.DEFAULTS,...st};const logs=[];let mn=1e9,mx=0,minRest=99,out=[];
 for(let w=1;w<=52;w++)['A','B','C'].forEach((s,i)=>{const date=E.addDays(E.weekStart(w),[0,2,4][i]);if(skip(w,s))return;
  const L=E.levels(logs,st,date),S=E.buildSession(w,s,L,st);
  if(S.steps.some(x=>!(x.secs>0)||!Number.isInteger(x.secs)))throw Error('bad secs '+w+s+JSON.stringify(S.steps.filter(x=>!(x.secs>0))));
  for(const x of st.avoid)if(S.steps.some(q=>q.ex===x))throw Error('avoid broken '+x);
  if(!E.isLight(w)){mn=Math.min(mn,S.secs);mx=Math.max(mx,S.secs)} if(S.rest)minRest=Math.min(minRest,S.rest);
  const T=E.tally(S,S.steps.map((_,i)=>i),st.kg);
  if([1,4,13,26,39,51].includes(w))out.push(w+s+' '+(S.secs/60).toFixed(1)+'m r'+S.rest+' '+T.vol+'kg sw'+T.swings+' '+S.moves.map(m=>m.ex+' '+m.sets+'x'+(m.d.reps||m.d.secs+'s')+(m.d.tempo?'~':'')).join(', '));
  logs.push({kind:'session',week:w,slot:s,date,kg:st.kg,rate:typeof rate=='function'?rate(w):rate,...T});});
 const L=E.levels(logs,st,'2027-12-31');
 console.log('\n==',String(rate).slice(0,30),JSON.stringify(st.avoid),'mins',(mn/60).toFixed(1),(mx/60).toFixed(1),'minRest',minRest,'n',logs.length,'kg',logs.reduce((a,l)=>a+l.vol,0),'swings',logs.reduce((a,l)=>a+l.swings,0),E.streak(logs,st,'2027-12-31'));
 console.log(Object.entries(L).map(([k,v])=>k+' '+v+'/'+E.topRung(k)).join(', '));return out}
console.log(year('right').join('\n'));year('easy');year('hard');year(w=>w%3?'right':'hard');
year('right',{avoid:['swing','squat','pushup']});year('right',{dbpress:true});year('right',{},w=>w>10&&w<15);
year('right',{off:[11,12]},w=>w==11||w==12);
console.log(E.weekStart(1),E.weekStart(52),E.weekOf('2026-12-23'),E.weekOf('2027-12-31'),E.day('2027-01-04').getDay());
