// Run with: node tests/early.test.js
const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname,'../extension/src/early.js'),'utf8');
const K='WebFEAllStudioByChannel__enable_analytics_hub_web',C='WebFEAllStudioByChannel__enable_content_hub_web';
function host(extra){
 const replaced=[];const win={};const ds={};const timers=[];
 const ctx={window:win,location:{pathname:'/channel/X/analytics/hub_overview',search:''},history:{state:null,replaceState:(a,b,u)=>replaced.push(u)},document:{documentElement:{dataset:ds},addEventListener(){}},
  sessionStorage:{getItem:()=>null},localStorage:{getItem:()=>null},Date,Number,String,Object,
  setInterval(fn){timers.push(fn);return timers.length;},clearInterval(){},requestAnimationFrame(){},
  MutationObserver:function(){return {observe(){},disconnect(){}};}};
 if(extra) Object.assign(ctx,extra(ctx,win,ds,replaced,timers));
 return {ctx,win,ds,replaced,timers};
}
const mk=()=>{const data={};return {d(){return data},data_:data,get(k){return data[k]},set(...a){if(a.length>1)data[a[0]]=a[1];else Object.assign(data,a[0])}}};
function run(flags,{path='/channel/X/analytics/hub_overview',pre=false,skip=null,form='obj',replaceFlags=false,search=''}={}){
 const {ctx,win,ds,replaced}=host((ctx)=>{ctx.sessionStorage={getItem:k=>skip};ctx.location={pathname:path,search};});
 if(pre)win.ytcfg=mk();
 vm.runInNewContext(code,ctx);
 if(!pre)win.ytcfg=mk();
 if(form==='obj')win.ytcfg.set({EXPERIMENT_FLAGS:flags});else win.ytcfg.set('EXPERIMENT_FLAGS',flags);
 if(replaceFlags)win.ytcfg.set({EXPERIMENT_FLAGS:{...flags,[K]:true}});
 const f=win.ytcfg.d().EXPERIMENT_FLAGS;
 return {hub:f[K],content:f[C],ds,replaced,flags:f};
}
// Another extension redefines window.ytcfg after our script (the ad-blocker race).
function runStolen(flags,{path='/channel/X/analytics/hub_overview',nonConfigurable=false}={}){
 const {ctx,win,ds,replaced,timers}=host((ctx)=>{ctx.location={pathname:path,search:''};});
 vm.runInNewContext(code,ctx);
 let stolen=mk();
 const desc={configurable:!nonConfigurable,get(){return stolen;},set(v){stolen=v;}};
 if(nonConfigurable){
  // Recreate a clean window so ytcfg is already non-configurable before our script runs.
  const h=host((ctx)=>{ctx.location={pathname:path,search:''};});
  Object.defineProperty(h.win,'ytcfg',{configurable:false,get(){return stolen;},set(){}});
  vm.runInNewContext(code,h.ctx);
  stolen.set({EXPERIMENT_FLAGS:flags});
  h.timers.forEach((fn)=>{try{fn();}catch{}});
  const f=stolen.d().EXPERIMENT_FLAGS;
  return {hub:f[K],content:f[C],ds:h.ds,replaced:h.replaced,flags:f};
 }
 Object.defineProperty(win,'ytcfg',desc);
 stolen.set({EXPERIMENT_FLAGS:flags});
 timers.forEach((fn)=>{try{fn();}catch{}});
 const f=stolen.d().EXPERIMENT_FLAGS;
 return {hub:f[K],content:f[C],ds,replaced,flags:f};
}
let failed=0;
const t=(n,r,ok)=>{const pass=ok(r);if(!pass)failed++;console.log(pass?'PASS':'FAIL',n,JSON.stringify(r, (k,v)=>k==='flags'?undefined:v));};
t('new channel',run({[K]:true,[C]:true}),r=>r.hub===false&&r.content===false&&r.ds.ogNative==='1'&&r.replaced[0]==='/channel/X/analytics/tab-overview/period-default');
t('old channel (no flags)',run({other:true}),r=>r.hub===undefined&&!r.ds.ogNative&&!r.replaced.length);
t('flag present but false',run({[K]:false}),r=>r.hub===false&&!r.ds.ogNative);
t('ytcfg before script',run({[K]:true},{pre:true}),r=>r.hub===false);
t('key,value set',run({[K]:true},{form:'kv'}),r=>r.hub===false);
t('flags replaced later',run({[K]:true},{replaceFlags:true}),r=>r.hub===false);
t('not hub path',run({[K]:true},{path:'/channel/X/videos/upload'}),r=>r.hub===false&&!r.replaced.length);
t('stood down',run({[K]:true},{skip:String(Date.now()+9e5)}),r=>r.hub===true&&!r.ds.ogNative);
t('stand-down expired',run({[K]:true},{skip:String(Date.now()-5)}),r=>r.hub===false);
t('explore link keeps its query',run({[K]:true},{path:'/channel/X/analytics/hub_overview/explore',search:'?a=1'}),r=>r.replaced[0]==='/channel/X/analytics/tab-overview/period-default/explore?a=1');
t('video hub path',run({[K]:true},{path:'/video/VID/analytics/hub_overview'}),r=>r.hub===false&&r.replaced[0]==='/video/VID/analytics/tab-overview/period-default');
t('video explore link keeps its query',run({[K]:true},{path:'/video/VID/analytics/hub_overview/explore',search:'?a=1'}),r=>r.replaced[0]==='/video/VID/analytics/tab-overview/period-default/explore?a=1');
t('later write cannot turn flag back on',run({[K]:true}),r=>{r.flags[K]=true;return r.flags[K]===false;});
t('ytcfg stolen after hook',runStolen({[K]:true,[C]:true}),r=>r.hub===false&&r.content===false&&r.ds.ogNative==='1'&&r.replaced[0]==='/channel/X/analytics/tab-overview/period-default');
t('ytcfg already non-configurable',runStolen({[K]:true,[C]:true},{nonConfigurable:true}),r=>r.hub===false&&r.content===false&&r.ds.ogNative==='1'&&r.replaced[0]==='/channel/X/analytics/tab-overview/period-default');
process.exit(failed?1:0);
