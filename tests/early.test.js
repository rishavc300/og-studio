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
 if(replaceFlags)win.ytcfg.set({EXPERIMENT_FLAGS:{...flags,[C]:true}});
 const f=win.ytcfg.d().EXPERIMENT_FLAGS;
 return {hub:f[K],content:f[C],ds,replaced};
}
let failed=0;
const t=(n,r,ok)=>{const pass=ok(r);if(!pass)failed++;console.log(pass?'PASS':'FAIL',n,JSON.stringify(r));};
t('new channel: content disabled, analytics left on hub_overview',run({[K]:true,[C]:true}),r=>r.hub===true&&r.content===false&&r.ds.ogContent==='1'&&!r.ds.ogNative&&!r.replaced.length);
t('old channel (no flags)',run({other:true}),r=>r.hub===undefined&&r.content===undefined&&!r.ds.ogContent&&!r.replaced.length);
t('content flag present but false',run({[C]:false}),r=>r.content===false&&!r.ds.ogContent);
t('ytcfg before script',run({[C]:true},{pre:true}),r=>r.content===false&&r.ds.ogContent==='1');
t('key,value set',run({[C]:true},{form:'kv'}),r=>r.content===false&&r.ds.ogContent==='1');
t('flags replaced later',run({[C]:true},{replaceFlags:true}),r=>r.content===false);
t('stood down',run({[C]:true},{skip:String(Date.now()+9e5)}),r=>r.content===true&&!r.ds.ogContent);
t('stand-down expired',run({[C]:true},{skip:String(Date.now()-5)}),r=>r.content===false&&r.ds.ogContent==='1');
t('renamed content flag still caught',run({'WebFEAllStudioByChannel__enable_content_hub_web_v3':true}),r=>r.ds.ogContent==='1'&&!r.ds.ogNative);
t('renamed analytics flag left alone',run({[K+'_v2']:true}),r=>!r.ds.ogNative&&!r.replaced.length);

// contentHub* channel features are disabled while analyticsHub* stays enabled so hub_overview loads.
async function feat({alias=true,lateResolve=true,skip=null,path='/channel/X/videos/upload'}={}){
 const ds={};const body='{"channels":[{"features":{"contentHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"},"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}';
 const win={fetch:async(u)=>new Response(body,{status:200})};
 const ctx={window:win,location:{pathname:path,search:''},history:{state:null,replaceState:()=>{}},document:{documentElement:{dataset:ds}},
  sessionStorage:{getItem:()=>skip},localStorage:{getItem:()=>null},Date,Number,String,Object,Response,Promise};
 vm.runInNewContext(code,ctx);
 const o=alias?(win.chunkedPrefetchResolvers=Object.create(null)):(win.chunkedPrefetchResolvers={});
 const e={};let got;(alias?o:win.chunkedPrefetchResolvers)['id-0']=e;
 if(lateResolve)new Promise(res=>{e.resolve=v=>{got=v;res(v)}});else e.resolve=v=>{got=v};
 win.chunkedPrefetchResolvers['id-0'].resolve({features:{contentHubEligible:{status:'CREATOR_FEATURE_STATUS_ENABLED'},analyticsHubEligible:{status:'CREATOR_FEATURE_STATUS_ENABLED'}}});
 const f=await (await win.fetch('https://studio.youtube.com/youtubei/v1/creator/get_creator_channels?alt=json')).json();
 const other=await (await win.fetch('https://studio.youtube.com/youtubei/v1/other')).json();
 return {
  inlineContent:got.features.contentHubEligible.status,
  inlineAnalytics:got.features.analyticsHubEligible.status,
  fetchedContent:f.channels[0].features.contentHubEligible.status,
  fetchedAnalytics:f.channels[0].features.analyticsHubEligible.status,
  otherContent:other.channels[0].features.contentHubEligible.status,
  ds,
 };
}

function xhrRun({responseType='',url='https://studio.youtube.com/youtubei/v1/creator/get_creator_channels?alt=json',skip=null}={}){
 const ds={};const body='{"channels":[{"features":{"contentHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"},"analyticsHubEligible":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}]}';
 class X{open(m,u){this.u=u}send(){this.readyState=4;this._t=body}}
 Object.defineProperty(X.prototype,'responseText',{configurable:true,get(){return this._t}});
 Object.defineProperty(X.prototype,'response',{configurable:true,get(){return this.responseType==='json'?JSON.parse(this._t):this._t}});
 const ctx={window:{},XMLHttpRequest:X,Blob,location:{pathname:'/channel/X/videos/upload',search:''},history:{state:null,replaceState:()=>{}},document:{documentElement:{dataset:ds}},
  sessionStorage:{getItem:()=>skip},localStorage:{getItem:()=>null},Date,Number,String,Object,Response,Promise};
 vm.runInNewContext(code,ctx);
 const x=new X();x.responseType=responseType;x.open('POST',url);x.send();
 const r=responseType==='json'?x.response:JSON.parse(x.response);const t=JSON.parse(x.responseText);
 return {
  content:r.channels[0].features.contentHubEligible.status,
  analytics:r.channels[0].features.analyticsHubEligible.status,
  textContent:t.channels[0].features.contentHubEligible.status,
  ds,
 };
}
async function renamed(){
 const ds={};const body='{"features":{"contentHubEligibleV2":{"status":"CREATOR_FEATURE_STATUS_ENABLED"},"channelShoppingHub":{"status":"CREATOR_FEATURE_STATUS_ENABLED"}}}';
 const win={fetch:async()=>new Response(body,{status:200})};
 const ctx={window:win,location:{pathname:'/channel/X/videos',search:''},history:{state:null,replaceState:()=>{}},document:{documentElement:{dataset:ds}},
  sessionStorage:{getItem:()=>null},localStorage:{getItem:()=>null},Date,Number,String,Object,Response,Promise};
 vm.runInNewContext(code,ctx);
 const f=await (await win.fetch('https://studio.youtube.com/youtubei/v1/creator/get_channel_dashboard')).json();
 win.chunkedPrefetchResolvers={'id-1':{resolve:v=>v}};
 const inl=win.chunkedPrefetchResolvers['id-1'].resolve(JSON.parse(body));
 return {fetched:f.features.contentHubEligibleV2.status,shop:f.features.channelShoppingHub.status,inline:inl.features.contentHubEligibleV2.status,inlineShop:inl.features.channelShoppingHub.status,ds};
}
(async()=>{
 const D='CREATOR_FEATURE_STATUS_DISABLED',E='CREATOR_FEATURE_STATUS_ENABLED';
 t('feature: alias + late resolve',await feat(),r=>r.inlineContent===D&&r.fetchedContent===D&&r.inlineAnalytics===E&&r.fetchedAnalytics===E&&r.otherContent===E&&r.ds.ogContent==='1');
 t('feature: plain object, resolve set first',await feat({alias:false,lateResolve:false}),r=>r.inlineContent===D&&r.inlineAnalytics===E);
 t('feature: stood down leaves data alone',await feat({skip:String(Date.now()+9e5)}).catch(()=>({inlineContent:E,fetchedContent:E})),r=>r.inlineContent===E&&r.fetchedContent===E);
 t('xhr: text response',xhrRun(),r=>r.content===D&&r.textContent===D&&r.analytics===E&&r.ds.ogContent==='1');
 t('xhr: json response',xhrRun({responseType:'json'}),r=>r.content===D&&r.analytics===E);
 t('xhr: other url untouched',xhrRun({url:'https://studio.youtube.com/youtubei/v1/other'}),r=>r.content===E&&r.textContent===E);
 t('xhr: stood down leaves data alone',xhrRun({skip:String(Date.now()+9e5)}),r=>r.content===E);
 t('renamed content feature caught, shopping hub left on',await renamed(),r=>r.fetched===D&&r.inline===D&&r.shop===E&&r.inlineShop===E&&r.ds.ogContent==='1');
 process.exit(failed?1:0);
})();
