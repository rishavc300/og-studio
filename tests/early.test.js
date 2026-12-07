// Run with: node tests/early.test.js
const fs=require('fs'),vm=require('vm');const code=fs.readFileSync(require('path').join(__dirname,'../extension/src/early.js'),'utf8');
const K='WebFEAllStudioByChannel__enable_analytics_hub_web',C='WebFEAllStudioByChannel__enable_content_hub_web';
function run(flags,{path='/channel/X/analytics/hub_overview',pre=false,skip=null,form='obj',replaceFlags=false,search=''}={}){
 const replaced=[];const win={};const ds={};
 const ctx={window:win,location:{pathname:path,search},history:{state:null,replaceState:(a,b,u)=>replaced.push(u)},document:{documentElement:{dataset:ds}},
  sessionStorage:{getItem:k=>skip},localStorage:{getItem:()=>null},Date,Number,String,Object};
 const mk=()=>{const data={};return {d(){return data},data_:data,get(k){return data[k]},set(...a){if(a.length>1)data[a[0]]=a[1];else Object.assign(data,a[0])}}};
 if(pre)win.ytcfg=mk();
 vm.runInNewContext(code,ctx);
 if(!pre)win.ytcfg=mk();
 if(form==='obj')win.ytcfg.set({EXPERIMENT_FLAGS:flags});else win.ytcfg.set('EXPERIMENT_FLAGS',flags);
 if(replaceFlags)win.ytcfg.set({EXPERIMENT_FLAGS:{...flags,[K]:true}});
 const f=win.ytcfg.d().EXPERIMENT_FLAGS;
 return {hub:f[K],content:f[C],ds,replaced};
}
let failed=0;
const t=(n,r,ok)=>{const pass=ok(r);if(!pass)failed++;console.log(pass?'PASS':'FAIL',n,JSON.stringify(r));};
t('new channel',run({[K]:true,[C]:true}),r=>r.hub===false&&r.content===false&&r.ds.ogNative==='1'&&r.replaced[0]==='/channel/X/analytics/tab-overview/period-default');
t('old channel (no flags)',run({other:true}),r=>r.hub===undefined&&!r.ds.ogNative&&!r.replaced.length);
t('flag present but false',run({[K]:false}),r=>r.hub===false&&!r.ds.ogNative);
t('ytcfg before script',run({[K]:true},{pre:true}),r=>r.hub===false);
t('key,value set',run({[K]:true},{form:'kv'}),r=>r.hub===false);
t('flags replaced later',run({[K]:true},{replaceFlags:true}),r=>r.hub===false);
t('not hub path',run({[K]:true},{path:'/channel/X/videos/upload'}),r=>r.hub===false&&!r.replaced.length);
t('stood down',run({[K]:true},{skip:String(Date.now()+9e5)}),r=>r.hub===true&&!r.ds.ogNative);
t('stand-down expired',run({[K]:true},{skip:String(Date.now()-5)}),r=>r.hub===false);
t('renamed flag still caught',run({[K+'_v2']:true}),r=>r.ds.ogNative==='1'&&r.replaced.length===1);
t('renamed content flag still caught',run({'WebFEAllStudioByChannel__enable_content_hub_web_v3':true}),r=>r.ds.ogContent==='1'&&!r.ds.ogNative);
t('explore link keeps its query',run({[K]:true},{path:'/channel/X/analytics/hub_overview/explore',search:'?a=1'}),r=>r.replaced[0]==='/channel/X/analytics/tab-overview/period-default/explore?a=1');

// Dec 2026: Studio gates the new page on the channel feature analyticsHubEligible, not the flag.
async function feat({alias=true,lateResolve=true,skip=null,path='/channel/X/analytics/hub_overview'}={}){
 const replaced=[];const ds={};const body='{"channels":[{"features":{"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}';
 const win={fetch:async(u)=>new Response(body,{status:200})};
 const ctx={window:win,location:{pathname:path,search:''},history:{state:null,replaceState:(a,b,u)=>replaced.push(u)},document:{documentElement:{dataset:ds}},
  sessionStorage:{getItem:()=>skip},localStorage:{getItem:()=>null},Date,Number,String,Object,Response,Promise};
 vm.runInNewContext(code,ctx);
 const o=alias?(win.chunkedPrefetchResolvers=Object.create(null)):(win.chunkedPrefetchResolvers={});
 const e={};let got;(alias?o:win.chunkedPrefetchResolvers)['id-0']=e;
 if(lateResolve)new Promise(res=>{e.resolve=v=>{got=v;res(v)}});else e.resolve=v=>{got=v};
 win.chunkedPrefetchResolvers['id-0'].resolve({features:{analyticsHubEligible:{status:'CREATOR_FEATURE_STATUS_ENABLED'}}});
 const f=await (await win.fetch('https://studio.youtube.com/youtubei/v1/creator/get_creator_channels?alt=json')).json();
 const other=await (await win.fetch('https://studio.youtube.com/youtubei/v1/other')).json();
 return {inline:got.features.analyticsHubEligible.status,fetched:f.channels[0].features.analyticsHubEligible.status,other:other.channels[0].features.analyticsHubEligible.status,ds,replaced};
}

// Studio also loads get_creator_channels over XMLHttpRequest (after the Content page).
function xhrRun({responseType='',url='https://studio.youtube.com/youtubei/v1/creator/get_creator_channels?alt=json',skip=null}={}){
 const ds={};const body='{"channels":[{"features":{"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}';
 class X{open(m,u){this.u=u}send(){this.readyState=4;this._t=body}}
 Object.defineProperty(X.prototype,'responseText',{configurable:true,get(){return this._t}});
 Object.defineProperty(X.prototype,'response',{configurable:true,get(){return this.responseType==='json'?JSON.parse(this._t):this._t}});
 const ctx={window:{},XMLHttpRequest:X,Blob,location:{pathname:'/channel/X/videos/upload',search:''},history:{state:null,replaceState:()=>{}},document:{documentElement:{dataset:ds}},
  sessionStorage:{getItem:()=>skip},localStorage:{getItem:()=>null},Date,Number,String,Object,Response,Promise};
 vm.runInNewContext(code,ctx);
 const x=new X();x.responseType=responseType;x.open('POST',url);x.send();
 const r=responseType==='json'?x.response:JSON.parse(x.response);const t=JSON.parse(x.responseText);
 return {response:r.channels[0].features.analyticsHubEligible.status,text:t.channels[0].features.analyticsHubEligible.status,ds};
}
// A renamed feature on another creator endpoint, plus an unrelated "Hub" feature that must stay on.
async function renamed(){
 const ds={};const body='{"features":{"analyticsHubEligibleV2":{"status":"CREATOR_FEATURE_STATUS_ENABLED"},"channelShoppingHub":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}';
 const win={fetch:async()=>new Response(body,{status:200})};
 const ctx={window:win,location:{pathname:'/channel/X/videos',search:''},history:{state:null,replaceState:()=>{}},document:{documentElement:{dataset:ds}},
  sessionStorage:{getItem:()=>null},localStorage:{getItem:()=>null},Date,Number,String,Object,Response,Promise};
 vm.runInNewContext(code,ctx);
 const f=await (await win.fetch('https://studio.youtube.com/youtubei/v1/creator/get_channel_dashboard')).json();
 win.chunkedPrefetchResolvers={'id-1':{resolve:v=>v}};
 const inl=win.chunkedPrefetchResolvers['id-1'].resolve(JSON.parse(body));
 return {fetched:f.features.analyticsHubEligibleV2.status,shop:f.features.channelShoppingHub.status,inline:inl.features.analyticsHubEligibleV2.status,inlineShop:inl.features.channelShoppingHub.status,ds};
}
(async()=>{
 const D='CREATOR_FEATURE_STATUS_DISABLED',E='CREATOR_FEATURE_STATUS_ENABLED';
 t('feature: alias + late resolve',await feat(),r=>r.inline===D&&r.fetched===D&&r.other===E&&r.ds.ogNative==='1'&&r.replaced[0]==='/channel/X/analytics/tab-overview/period-default');
 t('feature: plain object, resolve set first',await feat({alias:false,lateResolve:false}),r=>r.inline===D);
 t('feature: stood down leaves data alone',await feat({skip:String(Date.now()+9e5)}).catch(()=>({inline:E,fetched:E})),r=>r.inline===E&&r.fetched===E);
 t('xhr: text response',xhrRun(),r=>r.response===D&&r.text===D&&r.ds.ogNative==='1');
 t('xhr: json response',xhrRun({responseType:'json'}),r=>r.response===D);
 t('xhr: other url untouched',xhrRun({url:'https://studio.youtube.com/youtubei/v1/other'}),r=>r.response===E&&r.text===E);
 t('xhr: stood down leaves data alone',xhrRun({skip:String(Date.now()+9e5)}),r=>r.response===E);
 t('renamed feature caught, shopping hub left on',await renamed(),r=>r.fetched===D&&r.inline===D&&r.shop===E&&r.inlineShop===E&&r.ds.ogNative==='1');
 process.exit(failed?1:0);
})();
