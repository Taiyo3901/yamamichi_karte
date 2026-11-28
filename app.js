
// やまみちカルテ 共通処理（訪問診療・配達の両ページで使う）
// ページ側で window.SERVICE = 'visit' | 'delivery' を指定する
const SV=window.SERVICE||'visit';
// ===================== 定数・共通 =====================
const CAT={winter:'冬期規制',snow:'大雪規制',rain:'雨量規制',work:'通行止め'};
const S_LABEL={winter:'冬期',rain:'大雨',work:'工事',base:'通常'};
const WHEN={winter:'冬期',rain:'大雨時',work:'工事中'};
const COLORS={none:'#5b2a86',c3:'#d64545',c2:'#f2994a',c1:'#f2c94c',ok:'#c9ccd1',fade:'rgba(201,204,209,0.3)'};
const PURPOSE= SV==='delivery' ? {
  delivery:{label:'配達',stop:'配達先',start:'配送拠点',stay:5,stayName:'荷下ろし',want:'時間指定'}
} : {
  visit:{label:'訪問診療',stop:'訪問先',stay:30,want:'希望到着'},
  ride:{label:'通院送迎',stop:'医療機関',stay:60,stayName:'診察・待ち',tmode:'arr'}
};
const MAXSTOPS=SV==='delivery'?20:12;
const VEH={small:'軽・普通車',mid:'4t未満トラック',large:'4t以上車両'};
const DEFAULT_NAME=/^(出発地|配達先|訪問先|医療機関|指定地点)\d*$/;
const STAYS=[0,5,10,15,20,30,45,60,90,120];
const MUNI={34101:'広島市中区',34102:'広島市東区',34103:'広島市南区',34104:'広島市西区',34105:'広島市安佐南区',34106:'広島市安佐北区',34107:'広島市安芸区',34108:'広島市佐伯区',34202:'呉市',34203:'竹原市',34204:'三原市',34205:'尾道市',34207:'福山市',34208:'府中市',34209:'三次市',34210:'庄原市',34211:'大竹市',34212:'東広島市',34213:'廿日市市',34214:'安芸高田市',34215:'江田島市',34302:'府中町',34304:'海田町',34307:'熊野町',34309:'坂町',34368:'安芸太田町',34369:'北広島町',34431:'大崎上島町',34462:'世羅町',34545:'神石高原町'};
const GSI='<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">地理院タイル</a>';
const BASES=[
  {id:'std',name:'標準',tiles:'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',max:18,attr:GSI},
  {id:'pale',name:'淡色',tiles:'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',max:18,attr:GSI},
  {id:'photo',name:'航空写真',tiles:'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',max:18,attr:GSI},
  {id:'dark',name:'ダーク',tiles:'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',max:18,attr:GSI,paint:{'raster-brightness-min':0.86,'raster-brightness-max':0.1,'raster-saturation':-0.85},css:'filter:invert(1) grayscale(.85) brightness(.9)'},
  {id:'blank',name:'白地図',tiles:'https://cyberjapandata.gsi.go.jp/xyz/blank/{z}/{x}/{y}.png',max:14,attr:GSI},
  {id:'osm',name:'OSM',tiles:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',max:19,attr:'© <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'}
];
const THUMB=[10,889,406];
const VALHALLA='https://valhalla1.openstreetmap.de';
const ROUTE_COLOR=SV==='delivery'?'#1d2126':'#1e50a2', CASING=SV==='delivery'?'#f5c400':'#ffffff';
let MESH=null, REGS=null, HOSP=null, LINES=null, MIDX=null, FAC=null;
const FKIND={clinic:'診療所',office:'役場・支所',post:'郵便局'};
let mode='nav', purpose=SV==='delivery'?'delivery':'visit', scenario='base', regcat='all';
let STOPS=[], MARKERS=[], RESULT=null, KARTE=null;
const DUMMY={}; const $=id=>document.getElementById(id)||DUMMY[id]||(DUMMY[id]=document.createElement('div'));
function store(k,v){try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v));}catch(e){return null;}}
const MAPSET=Object.assign({base:'pale',regs:true,hosp:true,hill:false,mesh:false,fac:true,places:true},store('yk_map')||{});
let PLACES=store('yk_places')||[];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const z2h=s=>String(s||'').replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-0xFEE0));
const fmtPop=v=>Math.round(v).toLocaleString();
const fmtMin=v=>v==null?'—':Math.round(v)+'分';
const hm=min=>{const m=((Math.round(min)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
const dur=min=>{min=Math.max(1,Math.round(min));return min>=60?Math.floor(min/60)+'時間'+(min%60?min%60+'分':''):min+'分';};
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const md=d=>`${d.getMonth()+1}/${d.getDate()}（${'日月火水木金土'[d.getDay()]}）`;
const isMobile=()=>matchMedia('(max-width:760px)').matches;
function toast(t){const el=$('toast'); el.textContent=t; el.classList.add('on'); clearTimeout(toast.h); toast.h=setTimeout(()=>el.classList.remove('on'),2200);}
const ICON={
  warn:'<svg class="i s" viewBox="0 0 24 24"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>',
  block:'<svg class="i s" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9A7.902 7.902 0 014 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1A7.902 7.902 0 0120 12c0 4.42-3.58 8-8 8z"/></svg>',
  share:'<svg class="i s" viewBox="0 0 24 24"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 0018 8a3 3 0 10-3-3c0 .24.04.47.09.7L8.04 9.81A2.99 2.99 0 006 9a3 3 0 100 6c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92z"/></svg>',
  copy:'<svg class="i s" viewBox="0 0 24 24"><path d="M16 1H4a2 2 0 00-2 2v14h2V3h12V1zm3 4H8a2 2 0 00-2 2v14a2 2 0 002 2h11a2 2 0 002-2V7a2 2 0 00-2-2zm0 16H8V7h11v14z"/></svg>',
  save:'<svg class="i s" viewBox="0 0 24 24"><path d="M17 3H7a2 2 0 00-2 2v16l7-3 7 3V5a2 2 0 00-2-2z"/></svg>',
  drag:'<svg class="i s" viewBox="0 0 24 24"><path d="M20 9H4v2h16V9zM4 15h16v-2H4v2z"/></svg>',
  close:'<svg class="i s" viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
  pin:'<svg class="i s" viewBox="0 0 24 24"><path d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z"/></svg>',
  hosp:'<svg class="i s" viewBox="0 0 24 24"><path d="M19 3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2zm-2 11h-3v3h-4v-3H7v-4h3V7h4v3h3v4z"/></svg>',
  print:'<svg class="i s" viewBox="0 0 24 24"><path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z"/></svg>',
  plus:'<svg class="i s" viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z"/></svg>',
  star:'<svg class="i s" viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>',
  chev:'<svg class="i s" viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z"/></svg>'
};
function turnIcon(type){
  const A={8:0,22:0,17:0,25:0,9:45,23:45,18:45,20:45,10:90,11:135,12:180,13:180,14:-135,15:-90,16:-45,24:-45,19:-45,21:-45};
  if([1,2,3].includes(type)) return '<svg class="i s" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/></svg>';
  if([4,5,6].includes(type)) return '<svg class="i s" viewBox="0 0 24 24"><path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z"/></svg>';
  if([26,27].includes(type)) return '<svg class="i s" viewBox="0 0 24 24"><path d="M12 6V3L8 7l4 4V8c2.76 0 5 2.24 5 5s-2.24 5-5 5-5-2.24-5-5H5c0 3.87 3.13 7 7 7s7-3.13 7-7-3.13-7-7-7z"/></svg>';
  return `<svg class="i s" viewBox="0 0 24 24"><path d="M12 3l6 7h-4v11h-4V10H6z" transform="rotate(${A[type]??0} 12 12)"/></svg>`;
}

// ===================== 規制判定 =====================
function parseDay(s,isEnd){
  s=z2h(s).trim(); if(!s||/未定/.test(s)) return null;
  const m=s.match(/(\d{4})[\/\-](\d{1,2})(?:[\/\-](\d{1,2}))?/); if(!m) return null;
  const y=+m[1], mo=+m[2]-1;
  if(m[3]) return new Date(y,mo,+m[3]);
  if(/上旬/.test(s)) return new Date(y,mo,isEnd?10:1);
  if(/中旬/.test(s)) return new Date(y,mo,isEnd?20:11);
  if(/下旬/.test(s)) return isEnd?new Date(y,mo+1,0):new Date(y,mo,21);
  return isEnd?new Date(y,mo+1,0):new Date(y,mo,1);
}
const isWinter=d=>{const m=d.getMonth()+1;return m>=12||m<=3;};
const isHeavyOnly=p=>/[4４][tｔ]|大型/.test(p.kind||'');
function selDate(){const v=$('date').value; if(!v) return new Date(); const [y,m,d]=v.split('-').map(Number); return new Date(y,m-1,d);}
const flags={rain:false,snow:false};
const cond=()=>({date:selDate(),rain:flags.rain,snow:flags.snow,veh:$('veh').value});
function activeOn(p,c){
  if(p.cat==='work'){ if(isHeavyOnly(p)&&c.veh!=='large') return false; const s=parseDay(p.start,false), e=parseDay(p.end,true); return (!s||s<=c.date)&&(!e||c.date<=e); }
  if(p.cat==='winter') return isWinter(c.date);
  if(p.cat==='snow') return c.snow;
  if(p.cat==='rain') return c.rain;
  return false;
}
function periodText(p){
  if(p.cat==='work') return `${p.reason||'工事'}　${p.start||''}〜${p.end||''}`;
  if(p.cat==='winter') return '12月〜3月';
  if(p.cat==='snow') return '大雪時';
  if(p.cat==='rain'){const [h,d]=(p.th||'').split('/'); return `時間雨量${h||'—'}mm・連続雨量${d||'—'}mm超過時`;}
  return '';
}
function refreshRegState(){
  if(!REGS) return; const c=cond();
  REGS.features.forEach(f=>f.properties._act=activeOn(f.properties,c)?1:0);
  if(map.getSource('regs')) map.getSource('regs').setData(REGS);
  if(LINES&&map.getSource('rlines')){ LINES.features.forEach(f=>{const r=REGS.features[f.properties.rid]; f.properties._act=r?r.properties._act:0;}); map.getSource('rlines').setData(LINES); }
  const w=isWinter(c.date); $('winterchip').textContent=w?'冬期規制 適用中':'冬期規制 対象外'; $('winterchip').classList.toggle('on',w);
  const n=REGS.features.filter(f=>f.properties._act).length;
  const upd=(REGS.updated||'').replace(/（.*$/,'').trim();
  const age=(Date.now()-new Date(/\d{1,2}:\d{2}/.test(upd)?upd.replace(' ','T')+':00+09:00':upd+'T00:00:00+09:00'))/864e5;
  $('condnote').innerHTML=`通行不可区間 ${n}件・規制情報 ${esc(upd||'—')}時点`+(age>2?' <span style="color:var(--amber)">（更新から2日以上経過）</span>':'');
  regsList();
}

// ===================== 経路探索 =====================
function decode6(str){let i=0,lat=0,lon=0;const c=[];while(i<str.length){let b,s=0,r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<s;s+=5}while(b>=32);lat+=(r&1)?~(r>>1):(r>>1);s=0;r=0;do{b=str.charCodeAt(i++)-63;r|=(b&31)<<s;s+=5}while(b>=32);lon+=(r&1)?~(r>>1):(r>>1);c.push([lon/1e6,lat/1e6]);}return c;}
async function vRoute(pts,blocks){
  const body={locations:pts.map(p=>({lat:p.y,lon:p.x,type:'break'})),costing:'auto',directions_options:{language:'ja-JP',units:'kilometers'}};
  if(blocks&&blocks.length){const D=0.0004, u=[...new Map(blocks.map(b=>[b.x.toFixed(5)+','+b.y.toFixed(5),b])).values()]; body.exclude_polygons=u.slice(0,24).map(b=>[[b.x-D,b.y-D],[b.x+D,b.y-D],[b.x,b.y+D],[b.x-D,b.y-D]]);}
  for(let a=0;a<3;a++){
    try{
      const r=await fetch(VALHALLA+'/route',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(r.status===429){await sleep(3000);continue;}
      const j=await r.json();
      if(!j.trip) return {err:j.error||('HTTP '+r.status),code:j.error_code};
      const legs=j.trip.legs.map(l=>({time:l.summary.time,len:l.summary.length,shape:decode6(l.shape),man:l.maneuvers||[]}));
      return {legs,time:j.trip.summary.time,len:j.trip.summary.length,shape:legs.flatMap(l=>l.shape)};
    }catch(e){await sleep(1500);}
  }
  return {err:'経路サーバーに接続不可',code:-1};
}
function shapeIndex(shape){
  const G=new Map(), k=(x,y)=>Math.floor(x/0.005)+','+Math.floor(y/0.005);
  for(let i=0;i<shape.length-1;i++){const a=shape[i],b=shape[i+1];for(const key of new Set([k(a[0],a[1]),k(b[0],b[1]),k((a[0]+b[0])/2,(a[1]+b[1])/2)])){if(!G.has(key))G.set(key,[]);G.get(key).push(i);}}
  return {shape,G};
}
function distM(idx,x,y){
  const cx=Math.floor(x/0.005), cy=Math.floor(y/0.005); let best=Infinity; const kx=111320*Math.cos(y*Math.PI/180), ky=110570;
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const L=idx.G.get((cx+dx)+','+(cy+dy)); if(!L) continue;
    for(const i of L){const a=idx.shape[i],b=idx.shape[i+1]; const ax=(a[0]-x)*kx,ay=(a[1]-y)*ky,vx=(b[0]-a[0])*kx,vy=(b[1]-a[1])*ky; const L2=vx*vx+vy*vy; let t=L2?-(ax*vx+ay*vy)/L2:0; t=Math.max(0,Math.min(1,t)); const d=Math.hypot(ax+t*vx,ay+t*vy); if(d<best)best=d;}}
  return best;
}
// 規制区間の線を40mごとの点列にする（座標の飛び値800m超は切る）
const STEP=40;
function densify(parts){
  const out=[];
  for(const ln of parts){ let cur=[ln[0]];
    for(let i=0;i<ln.length-1;i++){ const a=ln[i],b=ln[i+1], d=Math.hypot((b[0]-a[0])*91300,(b[1]-a[1])*111000);
      if(d>800){ if(cur.length>1) out.push(cur); cur=[b]; continue; }
      const n=Math.max(1,Math.ceil(d/STEP)); for(let k=1;k<=n;k++) cur.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]); }
    if(cur.length>1) out.push(cur); }
  return out;
}
// 規制区間が経路と重なるか。線データがあれば「経路と35m以内で連続する長さ」で判定し、重なりの中央を塞ぐ
function hitOnRoute(idx,f){
  const dense=LINES&&LINES.dense[f.properties.rid];
  if(dense){ let best=null,total=0;
    for(const pts of dense){ let run=[]; const flush=()=>{ if(run.length){ const L=(run.length-1)*STEP; if(!best||L>best.L) best={L,p:run[Math.floor(run.length/2)]}; } run=[]; };
      for(let i=0;i<pts.length;i++){ if(i) total+=STEP; if(distM(idx,pts[i][0],pts[i][1])<=35) run.push(pts[i]); else flush(); } flush(); }
    if(!best) return null; const need=Math.min(120,Math.max(STEP,total*0.6));
    return best.L>=need?{x:best.p[0],y:best.p[1],d:0,len:best.L}:null; }
  const [x,y]=f.geometry.coordinates; const d=distM(idx,x,y); return d<80?{x,y,d}:null;
}
const onRouteList=(idx,filter)=>REGS.features.filter(f=>filter(f.properties)).map(f=>({f,pt:hitOnRoute(idx,f)})).filter(o=>o.pt);

async function planRoute(isCurrent,opt={}){
  const c=opt.c||cond(), ret=$('ret').checked; const act=p=>activeOn(p,c);
  let stops=filled();
  const seq=s=>ret?[...s,{...s[0],back:true}]:s;
  const status=t=>{ if(!isCurrent()) return; if(opt.status) opt.status(t); else $('result').innerHTML=`<div class="loading"><span class="spin"></span>${t}</div>`; };
  const skipped=[];
  async function dropUnreachable(blocks,why){
    let cur=stops[0]; const keep=[cur];
    for(const s of stops.slice(1)){ if(!isCurrent()) return; const t=await vRoute([cur,s],blocks); await sleep(250); if(t.err) skipped.push({s,why}); else {keep.push(s);cur=s;} }
    stops=keep;
  }
  status('経路探索中');
  let normal=await vRoute(seq(stops),[]);
  if(!isCurrent()) return null;
  if(normal.err){
    if(normal.code===-1) return {fatal:normal.err,skipped};
    status('到達不可地点を確認中');
    await dropUnreachable([], '道路網から離れた地点');
    if(!isCurrent()) return null;
    if(stops.length<2) return {fatal:'到達可能な経由地なし',skipped};
    normal=await vRoute(seq(stops),[]); if(normal.err) return {fatal:'経路探索に失敗（'+normal.err+'）',skipped};
  }
  const blocked=[]; let today=normal;
  for(let round=0;round<4;round++){
    const hits=onRouteList(shapeIndex(today.shape),p=>act(p)&&!blocked.some(b=>b.f.properties.rid===p.rid));
    if(!hits.length) break;
    blocked.push(...hits); if(blocked.length>24) blocked.length=24;
    status(`通行不可区間を回避中（${blocked.length}件）`);
    await sleep(250);
    let r=await vRoute(seq(stops),blocked.map(b=>b.pt));
    if(!isCurrent()) return null;
    if(r.err){
      if(r.code===-1) return {fatal:r.err,skipped};
      status('到達不可地点を確認中');
      await dropUnreachable(blocked.map(b=>b.pt),'通行止め区間の先に位置し、迂回経路なし');
      if(!isCurrent()) return null;
      if(stops.length<2) return {fatal:'運行日の条件では到達可能な経由地なし',blocked,skipped};
      normal=await vRoute(seq(stops),[]); r=await vRoute(seq(stops),blocked.map(b=>b.pt));
      if(r.err) return {fatal:ret?'出発地への帰着経路なし':'経路探索に失敗（'+r.err+'）',blocked,skipped};
    }
    today=r;
  }
  const idx=shapeIndex(today.shape); const warns=[];
  const soon=new Date(c.date); soon.setDate(soon.getDate()+14);
  for(const {f} of onRouteList(idx,p=>!act(p))){
    const p=f.properties;
    if(p.cat==='work'){ if(isHeavyOnly(p)&&c.veh!=='large'){ const s=parseDay(p.start,false), e=parseDay(p.end,true); if((!s||s<=c.date)&&(!e||c.date<=e)) warns.push({p,t:`${p.kind}（${VEH[c.veh]}は通行可）`}); } else { const s=parseDay(p.start,false); if(s&&s>c.date&&s<=soon) warns.push({p,t:`${s.getMonth()+1}/${s.getDate()}から通行止め`}); } }
    else if(p.cat==='winter'){ const dec1=new Date(c.date.getFullYear(),11,1); if(dec1>c.date&&dec1<=soon) warns.push({p,t:'12/1から冬期規制'}); }
    else if(p.cat==='rain') warns.push({p,t:'大雨時通行止め（'+periodText(p)+'）'});
    else if(p.cat==='snow') warns.push({p,t:'大雪時通行止めの可能性'});
  }
  return {normal,today,blocked,skipped,warns,stops,ret,c,dep:$('dep').value,tmode:$('tmode').value,purpose};
}
const roadBadge=n=>{ const z=z2h(n); let m=z.match(/^国道(\d+)号(.*)$/); if(m) return `<span class="rb kd">${m[1]}</span>国道${m[1]}号${esc(m[2])}`; m=z.match(/^(主要地方道|一般県道)(.+)$/); if(m) return `<span class="rb ken">${m[1]==='主要地方道'?'主':'県'}</span>${esc(m[2])}`; return esc(n); };
function groupBlocked(B){const m=new Map(); for(const b of B){const p=b.f.properties, k=p.cat+'|'+p.name+'|'+(p.start||''); if(m.has(k)) m.get(k).n++; else m.set(k,{p,n:1});} return [...m.values()];}

// ===================== 配達順の自動最適化 =====================
let ORDER=(SV==='delivery'&&store('yk_order'))||'auto', OPT=null;
async function optimizeOrder(isCurrent){
  const f=filled(); if(f.length<4) return null;   // 出発地＋3件以上で最適化
  const c=cond(); const xs=f.map(s=>s.x), ys=f.map(s=>s.y);
  const cx=xs.reduce((a,b)=>a+b)/xs.length, cy=ys.reduce((a,b)=>a+b)/ys.length;
  const bb=[Math.min(...xs)-0.15,Math.min(...ys)-0.12,Math.max(...xs)+0.15,Math.max(...ys)+0.12];
  const blocks=REGS.features.filter(g=>activeOn(g.properties,c)).map(g=>({x:g.geometry.coordinates[0],y:g.geometry.coordinates[1]}))
    .filter(p=>p.x>=bb[0]&&p.x<=bb[2]&&p.y>=bb[1]&&p.y<=bb[3]).map(p=>({...p,k:kmBetween(p.x,p.y,cx,cy)})).sort((a,b)=>a.k-b.k).slice(0,24);
  const locs=[...f,f[0]];
  const body={locations:locs.map(p=>({lat:p.y,lon:p.x})),costing:'auto'};
  if(blocks.length){ const D=0.0004; body.exclude_polygons=blocks.map(b=>[[b.x-D,b.y-D],[b.x+D,b.y-D],[b.x,b.y+D],[b.x-D,b.y-D]]); }
  try{
    const r=await fetch(VALHALLA+'/optimized_route',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const j=await r.json(); if(!j.trip) return {err:j.error||r.status};
    const ord=j.trip.locations.map(l=>l.original_index).slice(1,-1);
    if(!isCurrent()) return null;
    const before=f.map(s=>s.i).join(','), next=[f[0],...ord.map(k=>f[k])];
    const changed=next.map(s=>s.i).join(',')!==before;
    STOPS=next.map(({i,...s})=>s);
    renderStops(); renderMarkers();
    return {changed};
  }catch(e){ return {err:'接続不可'}; }
}

let routeTimer=null, routeSeq=0;
function scheduleRoute(delay=500){
  clearTimeout(routeTimer); routeSeq++; schedSeq++; RESULT=null; drawRoute(null); $('sched').innerHTML='';
  const f=filled();
  $('empty').classList.toggle('hidden',f.length>0);
  if(!STOPS[0]||STOPS[0].x==null){ $('result').innerHTML=f.length?'<div class="loading">出発地を設定してください</div>':''; return; }
  if(f.length<2){ $('result').innerHTML='<div class="loading">経由地を設定してください</div>'; return; }
  $('result').innerHTML='<div class="loading"><span class="spin"></span>経路探索中</div>';
  routeTimer=setTimeout(async()=>{
    const my=++routeSeq, cur=()=>my===routeSeq;
    let R; OPT=null;
    if(SV==='delivery'&&ORDER==='auto'&&filled().length>=4){
      $('result').innerHTML='<div class="loading"><span class="spin"></span>配達順を最適化中</div>';
      const fixedT=await vRoute([...filled(),...($('ret').checked?[filled()[0]]:[])],[]);
      if(!cur()) return;
      OPT=await optimizeOrder(cur); if(!cur()) return;
      if(OPT&&!OPT.err&&!fixedT.err) OPT.fixedTime=fixedT.time;
    }
    try{ R=await planRoute(cur); }catch(e){ R={fatal:String(e),skipped:[]}; }
    if(!cur()||!R) return;
    if(OPT) R.opt=OPT;
    RESULT=R; renderResult(R);
  },delay);
}

function renderResult(R){
  const el=$('result');
  if(R.fatal){ el.innerHTML=`<div class="alerts"><div class="al r">${ICON.block}<div><b>${esc(R.fatal)}</b>${(R.skipped||[]).map(k=>`<div class="d">${esc(k.s.name)}：${esc(k.why)}</div>`).join('')}</div></div></div>`; drawRoute(null); return; }
  const c=R.c, extra=(R.today.time-R.normal.time)/60;
  const locs=(R.ret?[...R.stops,{...R.stops[0],back:true}]:R.stops).map(s=>s.back?s:{...s,...(STOPS[s.i]||{}),i:s.i});
  const t0=startMin(R,locs); let t=t0, stayTotal=0, endT=t;
  let tl=`<li><span class="t">${hm(t)}</span><span class="n"><i class="s">出</i></span><div class="b"><span class="nm">${esc(locs[0].name)}</span><span class="sub">　出発</span>`;
  R.today.legs.forEach((lg,i)=>{
    const to=locs[i+1], mins=lg.time/60;
    const man=lg.man.filter(m=>m.instruction).map(m=>`<li>${turnIcon(m.type)}<span>${esc(m.instruction)}</span><span>${m.length>=0.1?m.length.toFixed(1)+' km':''}</span></li>`).join('');
    tl+=`<div class="leg">${lg.len.toFixed(1)} km・${dur(mins)}　<details><summary>ルート案内${ICON.chev}</summary><ol class="man">${man}</ol></details></div></div></li>`;
    t+=mins; endT=t;
    if(to.back) tl+=`<li><span class="t">${hm(t)}</span><span class="n"><i class="s">着</i></span><div class="b"><span class="nm">${esc(to.name)}</span><span class="sub">　帰着</span>`;
    else { const st=+to.stay||0; stayTotal+=st;
      tl+=`<li><span class="t">${hm(t)}</span><span class="n"><i>${to.i}</i></span><div class="b"><span class="nm">${esc(to.name)}</span>${st?`<div class="sub">${esc(PURPOSE[R.purpose].stayName||'滞在')}${st}分・${hm(t+st)}発</div>`:'<span class="sub">　到着</span>'}${stopInfo(R,to,t)}`; t+=st; }
  });
  tl+='</div></li>';
  R.skipped.forEach(k=>{tl+=`<li class="sk"><span class="t">—</span><span class="n"><i class="x">×</i></span><div class="b"><span class="nm">${esc(k.s.name)}</span><div class="sub">到達不可</div></div></li>`;});
  const grp=groupBlocked(R.blocked);
  const mainTag=R.blocked.length?`<span class="tag a">${ICON.warn}通行規制回避ルート</span>`:`<span class="tag g">通常ルートで通行可</span>`;
  const depTxt=R.tmode==='arr'?`推奨出発 <b style="color:var(--ink)">${hm(t0)}</b>・`:'';
  let routes=`<div class="rt"><span class="bar"></span><div><div class="tm">${dur(R.today.time/60)}</div><div class="meta">${depTxt}${R.ret?'帰着':'到着'}予定 ${hm(endT)}${stayTotal?'・停車'+dur(stayTotal)+'含む':''}</div>${mainTag}</div><div class="km">${R.today.len.toFixed(1)} km</div></div>`;
  if(R.blocked.length) routes+=`<div class="rt alt"><span class="bar"></span><div><div class="tm">${dur(R.normal.time/60)}</div><div class="meta">通常ルート（運行日は通行不可）</div></div><div class="km">${R.normal.len.toFixed(1)} km</div></div>`;
  let al='';
  R.skipped.forEach(k=>al+=`<div class="al r">${ICON.block}<div><b>${esc(k.s.name)}</b>　到達不可<div class="d">${esc(k.why)}</div></div></div>`);
  grp.forEach(g=>al+=`<div class="al r">${ICON.block}<div><b>${roadBadge(g.p.name)}</b>${g.n>1?`（${g.n}区間）`:''}　回避<div class="d">${CAT[g.p.cat]}・${esc(periodText(g.p))}</div></div></div>`);
  R.warns.forEach(w=>al+=`<div class="al a">${ICON.warn}<div><b>${roadBadge(w.p.name)}</b><div class="d">${esc(w.t)}</div></div></div>`);
  const extraTxt=R.blocked.length?`<div class="sub" style="margin-top:6px">通常比 ${extra>=1?'+'+Math.round(extra)+'分':'±0分'}・${(R.today.len-R.normal.len>=0?'+':'')+(R.today.len-R.normal.len).toFixed(1)} km</div>`:'';
  let optTxt='';
  if(R.opt){ if(R.opt.err) optTxt=`<div class="al a">${ICON.warn}<div><b>配達順の自動最適化に失敗</b><div class="d">指定順で探索</div></div></div>`;
    else if(R.opt.fixedTime){ const sv=Math.round((R.opt.fixedTime-R.normal.time)/60); optTxt=`<div class="optnote">${R.opt.changed?`配達順を最適化：登録順より<b>${sv>0?sv+'分短縮':'同等'}</b>`:'登録順が最短'}</div>`; } }
  const itin=SV==='delivery'?deliveryTable(R,locs,t0):`<ul class="tl">${tl}</ul>`;
  el.innerHTML=`${SV==='delivery'?deliverySummary(R,locs,stayTotal,endT,t0):''}<div class="routes">${routes}</div>${extraTxt}${optTxt}
    ${al?`<div class="alerts">${al}</div>`:''}
    <div class="acts"><button class="act" id="a-share">${ICON.share}共有</button><button class="act" id="a-text">${ICON.copy}行程表</button><button class="act" id="a-print">${ICON.print}印刷</button><button class="act" id="a-save">${ICON.save}保存</button></div>
    <h3>${md(c.date)} ${SV==='delivery'?'配達順':'行程'}</h3>${itin}
    <h3>14日間の通行見通し</h3>${outlook(R)}`;
  $('a-share').onclick=shareLink; $('a-text').onclick=()=>copy(routeText(R),'行程表をコピー'); $('a-save').onclick=saveRoute; $('a-print').onclick=()=>printRoute(R);
  el.querySelectorAll('.day').forEach(d=>d.onclick=()=>{ $('date').value=d.dataset.d; condChanged(); });
  renderSchedForm(R);
  drawRoute(R);
  if(isMobile()){ if(sheetState==='peek') setSheet('half'); $('pbody').scrollTop=$('result').offsetTop-$('pbody').offsetTop-8; }
}
function deliverySummary(R,locs,stayTotal,endT,t0){
  const n=R.stops.length-1;
  return `<div class="dsum"><div><span>配達件数</span><b>${n}<small>件</small></b></div><div><span>総距離</span><b>${R.today.len.toFixed(1)}<small>km</small></b></div><div><span>運転時間</span><b>${dur(R.today.time/60)}</b></div><div><span>${R.ret?'帰着':'完了'}予定</span><b>${hm(endT)}</b></div></div>`;
}
function deliveryTable(R,locs,t0){
  let t=t0; const rows=[];
  R.today.legs.forEach((lg,i)=>{ const to=locs[i+1]; t+=lg.time/60;
    if(to.back){ rows.push(`<tr class="back"><td class="no">帰</td><td class="tm">${hm(t)}</td><td>${esc(to.name)}</td><td class="n">${lg.len.toFixed(1)}km<div class="d">${dur(lg.time/60)}</div></td></tr>`); return; }
    let w=''; if(to.want){ const [h,mi]=to.want.split(':').map(Number); const diff=Math.round(t-(h*60+mi)); w=diff>0?`<div class="late">指定${to.want}・${diff}分超過</div>`:`<div class="ontime">指定${to.want}・間に合う</div>`; }
    rows.push(`<tr><td class="no"><i>${i+1}</i></td><td class="tm">${hm(t)}</td><td><b>${esc(to.name)}</b>${w}</td><td class="n">${lg.len.toFixed(1)}km<div class="d">${dur(lg.time/60)}</div></td></tr>`);
    t+=+to.stay||0; });
  R.skipped.forEach(k=>rows.push(`<tr class="ng"><td class="no"><i>×</i></td><td class="tm">—</td><td><b>${esc(k.s.name)}</b><div class="late">配達不可・別日配達を検討</div></td><td></td></tr>`));
  return `<table class="dtab"><thead><tr><th>順</th><th>到着</th><th>配達先</th><th class="n">区間</th></tr></thead><tbody><tr class="back"><td class="no">発</td><td class="tm">${hm(t0)}</td><td>${esc(locs[0].name)}</td><td></td></tr>${rows.join('')}</tbody></table>`;
}
function startMin(R,locs){
  const dp=R.dep.split(':').map(Number); const v=dp[0]*60+dp[1];
  if(R.tmode!=='arr'||!R.today.legs.length) return v;
  return v-R.today.legs[0].time/60-10;   // 到着指定：最初の経由地に10分前着
}
// 経由地ごとの補足（1kmメッシュの値を参照）
function meshAt(x,y){
  const a=Math.floor(y*1.5), b=Math.floor(x-100), yy=y*1.5-a, xx=x-100-b, c=Math.floor(yy*8), d=Math.floor(xx*8), e=Math.floor((yy*8-c)*10), f=Math.floor((xx*8-d)*10);
  return MIDX&&MIDX.get(`${a}${b}${c}${d}${e}${f}`);
}
function stopInfo(R,to,arr){
  const m=meshAt(to.x,to.y); const out=[];
  if(PURPOSE[R.purpose].want&&to.want){ const [h,mi]=to.want.split(':').map(Number); const diff=Math.round(arr-(h*60+mi));
    out.push(diff>0?`<span class="late">希望${to.want}・${diff}分遅延</span>`:`<span class="ontime">希望${to.want}・${-diff}分前着</span>`); }
  if(m){
    if(R.purpose==='visit'&&m.base_min!=null){ const c=R.c; let ex=[];
      for(const s of [isWinter(c.date)?'winter':null,c.rain?'rain':null,'work']){ if(!s) continue; const e=extraOf(m,s); if(e==='none') ex.push(`${S_LABEL[s]}時 到達不可`); else if(e!=null) ex.push(`${S_LABEL[s]}時 +${Math.round(e)}分`); }
      out.push(`最寄医療機関 <b>${esc(m.hosp)}</b> ${fmtMin(m.base_min)}${ex.length?`（<span class="late">${ex.join('・')}</span>）`:''}`); }
  }
  return out.length?`<div class="info">${out.join('<br>')}</div>`:'';
}
// 今後14日間：通常ルート上で通行不可になる区間
function outlook(R){
  const idx=shapeIndex(R.normal.shape);
  const hits=REGS.features.map(f=>({f,pt:hitOnRoute(idx,f)})).filter(o=>o.pt);
  const base=new Date(R.c.date); let cells='', notes=[], prev=null;
  const lab=o=>`${o.f.properties.name}（${CAT[o.f.properties.cat]}）`;
  for(let k=0;k<14;k++){
    const d=new Date(base); d.setDate(d.getDate()+k);
    const c={...R.c,date:d}; const act=hits.filter(o=>activeOn(o.f.properties,c));
    const cond=act.length?'ng':(hits.some(o=>['rain','snow'].includes(o.f.properties.cat))?'wn':'ok');
    const ids=new Set(act.map(o=>o.f.properties.rid));
    if(k>0&&prev){ const add=act.filter(o=>!prev.has(o.f.properties.rid)), del=hits.filter(o=>prev.has(o.f.properties.rid)&&!ids.has(o.f.properties.rid)), dt=`${d.getMonth()+1}/${d.getDate()}`;
      if(add.length) notes.push(`${dt}から ${[...new Set(add.map(lab))].join('・')} 通行不可`);
      if(del.length) notes.push(`${dt}から ${[...new Set(del.map(lab))].join('・')} 解除`); }
    prev=ids;
    const w=d.getDay();
    cells+=`<button class="day ${cond}${k===0?' sel':''}${w===0?' sun':w===6?' sat':''}" data-d="${ymd(d)}" title="${act.length?'通常ルートに通行不可区間'+act.length+'件':'通常ルートで通行可'}">${'日月火水木金土'[w]}<b>${d.getMonth()+1}/${d.getDate()}</b><i></i></button>`;
  }
  const rainy=hits.filter(o=>o.f.properties.cat==='rain').length;
  return `<div class="cal">${cells}</div><div class="calnote"><span style="color:#c8102e">●</span>通行不可区間あり　<span style="color:#f9ab00">●</span>大雨・大雪時のみ規制　<span style="color:#0b7a55">●</span>規制なし${notes.length?'<br>'+notes.map(esc).join('<br>'):''}${rainy?`<br>通常ルート上に雨量規制区間 ${rainy}件`:''}</div>`;
}
function printRoute(R){
  const locs=(R.ret?[...R.stops,{...R.stops[0],back:true}]:R.stops).map(s=>s.back?s:{...s,...(STOPS[s.i]||{}),i:s.i});
  let t=startMin(R,locs); const rows=[`<tr><td>${hm(t)}</td><td>出発</td><td>${esc(locs[0].name)}</td><td></td><td></td></tr>`];
  R.today.legs.forEach((lg,i)=>{ t+=lg.time/60; const to=locs[i+1];
    if(to.back) rows.push(`<tr><td>${hm(t)}</td><td>帰着</td><td>${esc(to.name)}</td><td></td><td>${lg.len.toFixed(1)} km</td></tr>`);
    else { rows.push(`<tr><td>${hm(t)}</td><td>${to.i}</td><td>${esc(to.name)}${to.want?`（希望${to.want}）`:''}</td><td>${+to.stay?to.stay+'分':''}</td><td>${lg.len.toFixed(1)} km</td></tr>`); t+=+to.stay||0; } });
  let img=''; try{ img=`<img src="${map.getCanvas().toDataURL('image/png')}">`; }catch(e){}
  const al=[...groupBlocked(R.blocked).map(g=>`回避：${g.p.name}（${CAT[g.p.cat]}・${periodText(g.p)}）`),...R.skipped.map(k=>`到達不可：${k.s.name}`),...R.warns.map(w=>`注意：${w.p.name}（${w.t}）`)];
  $('print').innerHTML=`<h1>${PURPOSE[R.purpose].label} 行程表　${md(R.c.date)}</h1>
    <div>車両：${VEH[R.c.veh]}　総距離 ${R.today.len.toFixed(1)} km　運転時間 ${dur(R.today.time/60)}　規制情報 ${esc((REGS.updated||'').replace(/（.*$/,''))}時点</div>
    ${img}${al.map(a=>`<div class="pal">${esc(a)}</div>`).join('')}
    <table style="margin-top:8px"><thead><tr><th>時刻</th><th>No.</th><th>地点</th><th>${esc(PURPOSE[R.purpose].stayName||'滞在')}</th><th>区間距離</th></tr></thead><tbody>${rows.join('')}</tbody></table>
    <div style="margin-top:8px;font-size:11px">※所要時間は目安。現地の規制表示および道路管理者の発表を優先。</div>`;
  setTimeout(()=>window.print(),100);
}
function routeText(R){
  const P=PURPOSE[R.purpose]; const locs=(R.ret?[...R.stops,{...R.stops[0],back:true}]:R.stops).map(s=>s.back?s:{...s,...(STOPS[s.i]||{}),i:s.i}); let t=startMin(R,locs);
  const L=[`【${P.label}】${md(R.c.date)} 行程`,`${hm(t)} 出発　${locs[0].name}`];
  R.today.legs.forEach((lg,i)=>{t+=lg.time/60; const to=locs[i+1]; if(to.back) L.push(`${hm(t)} 帰着　${to.name}`); else {L.push(`${hm(t)} 到着　${to.name}${+to.stay?`（${P.stayName||'滞在'}${to.stay}分）`:''}`); t+=+to.stay||0;}});
  L.push(`総距離 ${R.today.len.toFixed(1)}km／運転時間 ${dur(R.today.time/60)}／車両 ${VEH[R.c.veh]}`);
  if(R.blocked.length) L.push('回避区間：'+groupBlocked(R.blocked).map(g=>`${g.p.name}（${CAT[g.p.cat]}）`).join('、'));
  if(R.skipped.length) L.push('到達不可：'+R.skipped.map(k=>k.s.name).join('、'));
  if(R.warns.length) L.push('注意区間：'+R.warns.map(w=>`${w.p.name}（${w.t}）`).join('、'));
  L.push(`※DoboX規制情報（${REGS.updated||'—'}時点）に基づく目安`);
  return L.join('\n');
}
async function copy(s,msg){ try{await navigator.clipboard.writeText(s); toast(msg);}catch(e){const ta=document.createElement('textarea');ta.value=s;document.body.appendChild(ta);ta.select();let ok=false;try{ok=document.execCommand('copy');}catch(_){} ta.remove(); toast(ok?msg:'コピー失敗');} }

// ===================== 経由地 =====================
const filled=()=>STOPS.map((s,i)=>({...s,i})).filter(s=>s.x!=null);
const blank=i=>({x:null,y:null,name:'',stay:i?PURPOSE[purpose].stay:0});
function resetStops(){ STOPS=[blank(0),blank(1)]; }
function setStop(i,x,y,name){
  while(i>=STOPS.length) STOPS.push(blank(STOPS.length));
  Object.assign(STOPS[i],{x:+x,y:+y,name:name||(i?PURPOSE[purpose].stop+i:(PURPOSE[purpose].start||'出発地'))});
  stopsChanged();
}
function addViaAt(x,y,name){ let i=STOPS.findIndex((s,k)=>k>0&&s.x==null); if(i<0) i=STOPS.length; if(i>MAXSTOPS){ toast(`${PURPOSE[purpose].stop}は最大${MAXSTOPS}件`); return; } setStop(i,x,y,name); }
function stopsChanged(){ renderStops(); renderMarkers(); renderExtra(); scheduleRoute(); }
function renderStops(){
  const P=PURPOSE[purpose];
  $('wp').innerHTML='<div class="rail"></div>'+STOPS.map((s,i)=>`<div class="wrow" data-i="${i}">
    <span class="wdot ${i?'':'start'} ${s.x==null&&i?'empty':''}">${i?i:'出'}</span>
    <div class="winput"><input type="text" value="${esc(s.name)}" placeholder="${i?P.stop+'を検索':(P.start||'出発地')+'を検索'}" autocomplete="off" aria-label="${i?P.stop:(P.start||'出発地')}"><div class="sugg hidden"></div></div>
    ${i?`<select class="stay" title="${P.stayName||'滞在'}時間" aria-label="${P.stayName||'滞在'}時間">${STAYS.map(v=>`<option value="${v}" ${+s.stay===v?'selected':''}>${v?(P.stayName||'滞在')+v+'分':'停車なし'}</option>`).join('')}</select>`:'<span></span>'}
    <span class="handle" title="ドラッグで並べ替え">${ICON.drag}</span>
    <button class="x" title="削除" aria-label="削除">${ICON.close}</button>
    ${PURPOSE[purpose].want&&i?`<div class="wsub">${PURPOSE[purpose].want}<input type="time" class="want" value="${esc(s.want||'')}" aria-label="${PURPOSE[purpose].want}"></div>`:''}
  </div>`).join('');
  $('wp').querySelectorAll('.wrow').forEach(row=>{
    const i=+row.dataset.i, inp=row.querySelector('input'), sug=row.querySelector('.sugg');
    inp.addEventListener('input',()=>suggest(i,inp,sug));
    inp.addEventListener('keydown',e=>{ const items=[...sug.querySelectorAll('div[data-k]')]; let k=items.findIndex(d=>d.classList.contains('on'));
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault(); if(!items.length) return; k=(k+(e.key==='ArrowDown'?1:-1)+items.length)%items.length; items.forEach((d,j)=>d.classList.toggle('on',j===k));}
      else if(e.key==='Enter'){e.preventDefault(); const it=items[k]||items[0]; if(it) it.dispatchEvent(new MouseEvent('mousedown'));} else if(e.key==='Escape'){sug.classList.add('hidden');}});
    inp.addEventListener('blur',()=>setTimeout(()=>{ if(!inp.isConnected) return; sug.classList.add('hidden'); const s=STOPS[i]; if(!s||s.x==null) return; const v=inp.value.trim();
      if(v&&v!==s.name){ s.name=v; renderMarkers(RESULT&&RESULT.skipped?RESULT.skipped.map(k=>k.s.i):null); if(RESULT){RESULT.stops.forEach(t=>{if(t.i===i)t.name=v;}); renderResult(RESULT);} } else if(!v) inp.value=s.name; },180));
    const st=row.querySelector('.stay'); if(st) st.onchange=()=>{STOPS[i].stay=+st.value; if(RESULT&&!RESULT.fatal) renderResult(RESULT); };
    const wt=row.querySelector('.want'); if(wt) wt.onchange=()=>{STOPS[i].want=wt.value; if(RESULT&&!RESULT.fatal) renderResult(RESULT); };
    row.querySelector('.x').onclick=()=>{ if(STOPS.length<=2) STOPS[i]=blank(i); else STOPS.splice(i,1); stopsChanged(); };
    dragSort(row.querySelector('.handle'),row,i);
  });
}
let sugTimer=null;
function suggest(i,inp,sug){
  clearTimeout(sugTimer); const q=inp.value.trim();
  if(!q){ sug.classList.add('hidden'); return; }
  sugTimer=setTimeout(async()=>{
    const items=[];
    const zq=z2h(q);
    PLACES.filter(p=>z2h(p.n).includes(zq)).slice(0,4).forEach(p=>items.push({ic:ICON.star,name:p.n,k:'登録地点',x:p.x,y:p.y}));
    if(HOSP&&SV!=='delivery') HOSP.features.filter(f=>z2h(f.properties.name).includes(zq)).slice(0,4).forEach(f=>items.push({ic:ICON.hosp,name:f.properties.name,k:'病院',x:f.geometry.coordinates[0],y:f.geometry.coordinates[1]}));
    if(FAC) FAC.features.filter(f=>(SV!=='delivery'||f.properties.k!=='clinic')&&z2h(f.properties.n).includes(zq)).slice(0,5).forEach(f=>items.push({ic:f.properties.k==='clinic'?ICON.hosp:ICON.pin,name:f.properties.n,k:FKIND[f.properties.k],x:f.geometry.coordinates[0],y:f.geometry.coordinates[1]}));
    if(q.length>=2){ try{ const j=await (await fetch('https://msearch.gsi.go.jp/address-search/AddressSearch?q='+encodeURIComponent(q))).json();
      j.filter(f=>/広島県/.test(f.properties.title)).slice(0,6).forEach(f=>items.push({ic:ICON.pin,name:f.properties.title.replace('広島県',''),k:'住所',x:f.geometry.coordinates[0],y:f.geometry.coordinates[1]})); }catch(e){} }
    if(inp.value.trim()!==q||!inp.isConnected) return;
    sug.innerHTML=items.length?items.map((it,k)=>`<div data-k="${k}">${it.ic}<span>${esc(it.name)}</span><span class="k">${it.k}</span></div>`).join(''):'<div class="sub">該当なし（地図クリックでも設定可）</div>';
    sug.classList.remove('hidden');
    sug.querySelectorAll('div[data-k]').forEach(d=>d.addEventListener('mousedown',e=>{e.preventDefault(); const it=items[+d.dataset.k]; setStop(i,it.x,it.y,it.name); flyIfFar(it.x,it.y);}));
  },250);
}
function dragSort(handle,row,i){
  handle.addEventListener('pointerdown',e=>{
    e.preventDefault(); handle.setPointerCapture(e.pointerId);
    const rows=[...$('wp').querySelectorAll('.wrow')], H=row.offsetHeight, y0=e.clientY; let to=i;
    row.classList.add('dragging');
    const move=ev=>{ const dy=ev.clientY-y0; row.style.transform=`translateY(${dy}px)`; to=Math.max(0,Math.min(rows.length-1,i+Math.round(dy/H)));
      rows.forEach((r,k)=>{ if(r===row) return; let s=0; if(i<to&&k>i&&k<=to) s=-H; if(i>to&&k<i&&k>=to) s=H; r.style.transition='transform .12s'; r.style.transform=s?`translateY(${s}px)`:''; }); };
    const up=()=>{ handle.removeEventListener('pointermove',move); handle.removeEventListener('pointerup',up); handle.removeEventListener('pointercancel',up);
      rows.forEach(r=>{r.style.transform='';r.style.transition='';}); row.classList.remove('dragging');
      if(to!==i){ const [s]=STOPS.splice(i,1); STOPS.splice(to,0,s); STOPS.forEach((s,k)=>{ if(k===0) s.stay=0; else if(!s.stay) s.stay=PURPOSE[purpose].stay; }); stopsChanged(); } };
    handle.addEventListener('pointermove',move); handle.addEventListener('pointerup',up); handle.addEventListener('pointercancel',up);
  });
}
function renderMarkers(skip){
  MARKERS.forEach(m=>m.remove()); MARKERS=[];
  STOPS.forEach((s,i)=>{ if(s.x==null) return;
    const el=document.createElement('div'); el.className='marker'+(i?'':' start')+(skip&&skip.includes(i)?' skip':''); el.innerHTML=`<div class="pin"><b>${i?i:'出'}</b></div>`; el.title=s.name;
    if(mode==='diag') el.style.display='none';
    const mk=new maplibregl.Marker({element:el,draggable:true,anchor:'bottom',offset:[0,0]}).setLngLat([s.x,s.y]).addTo(map);
    mk.on('dragend',async()=>{const p=mk.getLngLat(); STOPS[i].x=p.lng; STOPS[i].y=p.lat; const nm=await placeName(p.lng,p.lat); if(nm&&DEFAULT_NAME.test(STOPS[i].name)) STOPS[i].name=nm; stopsChanged();});
    MARKERS.push(mk);});
}
function drawRoute(R){
  const fc=a=>({type:'FeatureCollection',features:a});
  if(!map.getSource('rt-today')) return;
  if(!R||R.fatal){ ['rt-today','rt-normal','blocked'].forEach(s=>map.getSource(s).setData(fc([]))); return; }
  map.getSource('rt-today').setData(fc([{type:'Feature',geometry:{type:'LineString',coordinates:R.today.shape},properties:{}}]));
  map.getSource('rt-normal').setData(fc(R.blocked.length?[{type:'Feature',geometry:{type:'LineString',coordinates:R.normal.shape},properties:{}}]:[]));
  map.getSource('blocked').setData(fc(R.blocked.map(b=>({type:'Feature',geometry:{type:'Point',coordinates:[b.pt.x,b.pt.y]},properties:{name:b.f.properties.name}}))));
  renderMarkers(R.skipped.map(k=>k.s.i));
  const pts=R.today.shape.concat(R.blocked.length?R.normal.shape:[]).concat(filled().map(s=>[s.x,s.y]));
  const xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1]);
  map.fitBounds([[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]],{padding:fitPad(),maxZoom:14,duration:600});
}
function fitPad(){ if(isMobile()){ return {top:60,bottom:Math.min($('panel').offsetHeight+20,innerHeight*0.6),left:30,right:60}; } return {top:50,bottom:50,left:50,right:70}; }
function flyIfFar(x,y){ if(!map.getBounds().contains([x,y])) map.flyTo({center:[x,y],zoom:Math.max(map.getZoom(),11)}); }
async function placeName(x,y){
  try{ const j=await (await fetch(`https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${y.toFixed(6)}&lon=${x.toFixed(6)}`)).json();
    const r=j.results; if(!r) return null; return (MUNI[r.muniCd]||'')+(r.lv01Nm&&r.lv01Nm!=='－'?r.lv01Nm:'')||null; }catch(e){ return null; }
}

// ===================== 用途別の候補 =====================
const kmBetween=(x1,y1,x2,y2)=>Math.hypot((x1-x2)*91.3,(y1-y2)*111);   // 北緯34.7度付近
const nameCache=new Map();
function renderExtra(){
  const el=$('pextra'); const s0=STOPS[0];
  if(!MESH||!HOSP){ el.innerHTML=''; return; }
  const used=new Set(filled().map(s=>s.x.toFixed(4)+','+s.y.toFixed(4)));
  const head=(t,sub)=>`<div class="hd">${t}<span class="sub">${sub||''}</span></div>`;
  if(s0.x==null||SV==='delivery'){ el.innerHTML=''; return; }
  let items=[], title='', sub='';
  if(purpose==='ride'){
    title='近隣の医療機関'; sub='';
    const med=[...HOSP.features.map(f=>({f,d:'病院',name:f.properties.name})),...(FAC?FAC.features.filter(f=>f.properties.k==='clinic').map(f=>({f,d:'診療所',name:f.properties.n})):[])];
    items=med.map(o=>({x:o.f.geometry.coordinates[0],y:o.f.geometry.coordinates[1],name:o.name,d:o.d,k:kmBetween(o.f.geometry.coordinates[0],o.f.geometry.coordinates[1],s0.x,s0.y)}))
      .filter(o=>o.k>0.3).sort((a,b)=>a.k-b.k).slice(0,6);
  } else {
    const c=cond(); const sc=[isWinter(c.date)?'winter':null,c.rain?'rain':null,'work'].filter(Boolean);
    const ms=MESH.features.map(f=>{const p=f.properties; const ctr=meshCenter(p.id); return {p,x:ctr[0],y:ctr[1],k:kmBetween(ctr[0],ctr[1],s0.x,s0.y)};}).filter(o=>o.k<=15&&o.p.base_min!=null);
    { title='要配慮集落'; sub='15km圏';
      const sco=o=>{let w=0; for(const s of sc){const e=extraOf(o.p,s); if(e==='none') w=Math.max(w,999); else if(e!=null) w=Math.max(w,e);} return w;};
      items=ms.map(o=>({...o,w:sco(o)})).filter(o=>o.w>0).sort((a,b)=>b.w*b.p.p65-a.w*a.p.p65).slice(0,6)
        .map(o=>({...o,d:`65歳以上 ${fmtPop(o.p.p65)}人・${o.w>=999?'規制時 到達不可':'規制時 +'+Math.round(o.w)+'分'}`}));
      if(!items.length){ items=ms.sort((a,b)=>b.p.base_min*b.p.p65-a.p.base_min*a.p.p65).slice(0,6).map(o=>({...o,d:`65歳以上 ${fmtPop(o.p.p65)}人・病院 ${fmtMin(o.p.base_min)}`})); sub='15km圏'; }
    }
    items.forEach(o=>{ o.name=nameCache.get(o.p.id)||`${o.p.muni}（メッシュ${o.p.id}）`; });
  }
  items=items.filter(o=>!used.has(o.x.toFixed(4)+','+o.y.toFixed(4)));
  el.innerHTML=items.length?`<div class="pex">${head(title,sub)}${items.map((o,k)=>`<div class="cand"><div><div>${esc(o.name)}</div><div class="d">${esc(o.d)}</div></div><span class="d">${o.k.toFixed(1)} km</span><button data-k="${k}" title="経由地に追加" aria-label="経由地に追加">${ICON.plus}</button></div>`).join('')}</div>`:'';
  el.querySelectorAll('.cand button').forEach(b=>b.onclick=()=>{const o=items[+b.dataset.k]; addViaAt(o.x,o.y,o.name);});
  // 集落の地名を補う
  items.filter(o=>o.p&&!nameCache.has(o.p.id)).forEach(async o=>{ const nm=await placeName(o.x,o.y); if(nm){ nameCache.set(o.p.id,nm+' 周辺'); if(purpose!=='ride') renderExtraNames(); } });
}
let extraNameTimer=null;
function renderExtraNames(){ clearTimeout(extraNameTimer); extraNameTimer=setTimeout(renderExtra,300); }

// ===================== 配達先の一括登録 =====================
function findLocal(q){
  const z=z2h(q);
  const p=PLACES.find(p=>z2h(p.n)===z)||PLACES.find(p=>z2h(p.n).includes(z)); if(p) return {x:p.x,y:p.y,name:p.n};
  const f=FAC&&FAC.features.find(f=>(SV!=='delivery'||f.properties.k!=='clinic')&&z2h(f.properties.n)===z); if(f) return {x:f.geometry.coordinates[0],y:f.geometry.coordinates[1],name:f.properties.n};
  const h=SV!=='delivery'&&HOSP&&HOSP.features.find(f=>z2h(f.properties.name)===z); if(h) return {x:h.geometry.coordinates[0],y:h.geometry.coordinates[1],name:h.properties.name};
  return null;
}
async function geocode(q){
  try{ const j=await (await fetch('https://msearch.gsi.go.jp/address-search/AddressSearch?q='+encodeURIComponent(q))).json();
    const f=j.find(f=>/広島県/.test(f.properties.title)); return f?{x:f.geometry.coordinates[0],y:f.geometry.coordinates[1],name:f.properties.title.replace('広島県','')}:null; }catch(e){ return null; }
}
async function bulkAdd(){
  const lines=$('bulk-t').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if(!lines.length) return;
  const msg=$('bulk-msg'); const ng=[]; let ok=0;
  for(const [k,line] of lines.entries()){
    if(filled().length>MAXSTOPS){ ng.push(line+'（件数上限）'); continue; }
    msg.textContent=`検索中 ${k+1}/${lines.length}`;
    const parts=line.split(/[,，\t]/).map(s=>s.trim()).filter(Boolean);
    const label=parts.length>1?parts[0]:null, q=parts.length>1?parts.slice(1).join(' '):parts[0];
    const hit=findLocal(q)||await geocode(q);
    if(hit){ if(STOPS[0].x==null&&ok===0&&!filled().length){ setStop(0,hit.x,hit.y,label||hit.name); } else addViaAt(hit.x,hit.y,label||hit.name); ok++; } else ng.push(line);
    await sleep(120);
  }
  msg.innerHTML=`${ok}件登録${ng.length?`・<span class="late">見つからない ${ng.length}件</span>：${ng.map(esc).join('、')}`:''}`;
  if(!ng.length) $('bulk-t').value='';
}

// ===================== 登録地点 =====================
const placesFC=()=>({type:'FeatureCollection',features:PLACES.map((p,i)=>({type:'Feature',geometry:{type:'Point',coordinates:[p.x,p.y]},properties:{n:p.n,i}}))});
function savePlaces(){ store('yk_places',PLACES); if(map.getSource('places')) map.getSource('places').setData(placesFC()); }

// ===================== 巡回日程表 =====================
const WD='日月火水木金土';
let SCHED={days:null,freq:'w',span:56}, schedSeq=0;
function renderSchedForm(R){
  const days=SCHED.days||[R.c.date.getDay()];
  $('sched').innerHTML=`<div class="pex sched"><div class="hd">${SV==='delivery'?'配達日程表':'巡回日程表'}<span class="sub">${md(R.c.date)}から</span></div>
    <div class="seg" id="sc-days" style="margin-top:8px">${[1,2,3,4,5,6,0].map(w=>`<button data-w="${w}" class="${days.includes(w)?'on':''}">${WD[w]}</button>`).join('')}</div>
    <div class="ctl2">
      <label class="field">頻度<select id="sc-freq"><option value="w">毎週</option><option value="2w">隔週</option><option value="13">第1・3週</option><option value="24">第2・4週</option><option value="1">第1週のみ</option></select></label>
      <label class="field">期間<select id="sc-span"><option value="28">4週</option><option value="56">8週</option><option value="91">13週</option></select></label>
      <button class="chip on" id="sc-go">作成</button>
    </div><div id="sc-out"></div></div>`;
  $('sc-freq').value=SCHED.freq; $('sc-span').value=String(SCHED.span);
  document.querySelectorAll('#sc-days button').forEach(b=>b.onclick=()=>b.classList.toggle('on'));
  $('sc-go').onclick=()=>buildSched(R);
}
function schedDates(start,days,freq,span){
  const out=[];
  for(let k=0;k<span;k++){ const d=new Date(start); d.setDate(d.getDate()+k); if(!days.includes(d.getDay())) continue;
    const nth=Math.floor((d.getDate()-1)/7)+1, wk=Math.floor(k/7);
    if(freq==='2w'&&wk%2) continue; if(freq==='13'&&nth!==1&&nth!==3) continue; if(freq==='24'&&nth!==2&&nth!==4) continue; if(freq==='1'&&nth!==1) continue;
    out.push(d); }
  return out;
}
async function buildSched(R){
  const days=[...document.querySelectorAll('#sc-days button.on')].map(b=>+b.dataset.w);
  SCHED={days,freq:$('sc-freq').value,span:+$('sc-span').value};
  const out=$('sc-out'); const dates=schedDates(R.c.date,days,SCHED.freq,SCHED.span);
  if(!dates.length){ out.innerHTML='<div class="sumline">該当日なし</div>'; return; }
  const xs=R.stops.map(s=>s.x), ys=R.stops.map(s=>s.y), bb=[Math.min(...xs)-0.3,Math.min(...ys)-0.25,Math.max(...xs)+0.3,Math.max(...ys)+0.25];
  const near=REGS.features.filter(f=>{const [x,y]=f.geometry.coordinates; return x>=bb[0]&&x<=bb[2]&&y>=bb[1]&&y<=bb[3];});
  const groups=new Map();
  for(const d of dates){ const c={...R.c,date:d,rain:false,snow:false}; const key=near.filter(f=>activeOn(f.properties,c)).map(f=>f.properties.rid).join(',');
    if(!groups.has(key)) groups.set(key,{c,dates:[]}); groups.get(key).dates.push(d); }
  const my=++schedSeq, cur=()=>my===schedSeq, G=[...groups.values()]; let n=0;
  const prog=t=>{ if(cur()) out.innerHTML=`<div class="loading"><span class="spin"></span>${t}</div><div class="prog"><i style="width:${Math.round(n/G.length*100)}%"></i></div>`; };
  for(const g of G){ prog(`規制条件 ${n+1}/${G.length} を試算中（${dates.length}回分）`); g.R=await planRoute(cur,{c:g.c,status:()=>{}}); n++; if(!cur()) return; await sleep(300); }
  renderSched(R,G);
}
function schedRow(R,d,res){
  const visit=R.purpose==='visit', alt=visit?'オンライン診療へ切替':SV==='delivery'?'別日配達を検討':'日程変更を検討';
  if(!res) return {d,tag:'r',st:'試算失敗',min:'',note:''};
  if(res.fatal) return {d,tag:'r',st:'経路なし',min:'',note:res.fatal+'・'+alt};
  const min=Math.round(res.today.time/60), ex=Math.round((res.today.time-res.normal.time)/60);
  const rain=res.warns.some(w=>w.p.cat==='rain')?'・大雨時要確認':'';
  if(res.skipped.length) return {d,tag:'r',st:`到達不可 ${res.skipped.length}件`,min:dur(min),note:res.skipped.map(k=>k.s.name).join('、')+' → '+alt+rain};
  if(res.blocked.length) return {d,tag:'a',st:`回避 +${Math.max(0,ex)}分`,min:dur(min),note:groupBlocked(res.blocked).map(g=>g.p.name+'（'+CAT[g.p.cat]+'）').join('、')+rain};
  return {d,tag:'g',st:'通常',min:dur(min),note:rain.replace(/^・/,'')};
}
function renderSched(R,G){
  const rows=G.flatMap(g=>g.dates.map(d=>schedRow(R,d,g.R))).sort((a,b)=>a.d-b.d);
  const c={g:0,a:0,r:0}; rows.forEach(x=>c[x.tag]++);
  $('sc-out').innerHTML=`<div class="sumline">全${rows.length}回：通常 ${c.g}回・回避 ${c.a}回・<span style="color:var(--red)">要対応 ${c.r}回</span></div>
    <table><thead><tr><th>運行日</th><th>状態</th><th class="n">所要</th></tr></thead><tbody>${rows.map(x=>`<tr class="click" data-d="${ymd(x.d)}"><td>${x.d.getMonth()+1}/${x.d.getDate()}（${WD[x.d.getDay()]}）</td><td><span class="tag ${x.tag}" style="margin:0">${esc(x.st)}</span></td><td class="n">${x.min}</td></tr>${x.note?`<tr><td></td><td class="r" colspan="2">${esc(x.note)}</td></tr>`:''}`).join('')}</tbody></table>
    <div class="acts"><button class="act" id="sc-print">${ICON.print}印刷</button><button class="act" id="sc-csv">${ICON.copy}CSV出力</button></div>`;
  $('sc-out').querySelectorAll('tr.click').forEach(tr=>tr.onclick=()=>{ $('date').value=tr.dataset.d; condChanged(); });
  $('sc-csv').onclick=()=>{ const L=[['運行日','曜日','状態','所要時間','対応・備考'],...rows.map(x=>[ymd(x.d),WD[x.d.getDay()],x.st,x.min,x.note])];
    const csv='\ufeff'+L.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',')).join('\r\n');
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); a.download=`巡回日程表_${ymd(R.c.date)}.csv`; document.body.appendChild(a); a.click(); a.remove(); };
  $('sc-print').onclick=()=>{ $('print').innerHTML=`<h1>${esc(PURPOSE[R.purpose].label)} ${SV==='delivery'?'配達日程表':'巡回日程表'}</h1><div>${esc(R.stops.map(s=>s.name).join(' → '))}${R.ret?' → 帰着':''}　車両：${VEH[R.c.veh]}　規制情報 ${esc((REGS.updated||'').replace(/（.*$/,''))}時点</div>
      <div style="margin-top:6px">全${rows.length}回：通常 ${c.g}回・回避 ${c.a}回・要対応 ${c.r}回</div>
      <table style="margin-top:8px"><thead><tr><th>運行日</th><th>状態</th><th>所要</th><th>対応・備考</th></tr></thead><tbody>${rows.map(x=>`<tr><td>${x.d.getMonth()+1}/${x.d.getDate()}（${WD[x.d.getDay()]}）</td><td>${esc(x.st)}</td><td>${x.min}</td><td>${esc(x.note)}</td></tr>`).join('')}</tbody></table>
      <div style="margin-top:8px;font-size:11px">※大雨・大雪時の規制は含まない。現地の規制表示および道路管理者の発表を優先。</div>`; setTimeout(()=>window.print(),100); };
}

// ===================== 工事規制の影響試算 =====================
const SIM={picking:false,pts:[],marks:[],res:null,show:false}; let simSeq=0;
function togglePick(on){ SIM.picking=on; $('sim-pick').classList.toggle('pick',on); $('sim-pick').textContent=on?'地図をクリックして指定':'通行止め地点を指定'; map.getCanvas().style.cursor=on?'crosshair':''; }
function addSimPoint(x,y){ if(SIM.pts.length>=6){ toast('通行止め地点は最大6件'); return; } SIM.pts.push({x:+x,y:+y}); renderSimPts(); if(isMobile()&&sheetState==='peek') setSheet('half'); }
function renderSimPts(){
  SIM.marks.forEach(m=>m.remove());
  SIM.marks=SIM.pts.map((p,i)=>{ const el=document.createElement('div'); el.className='simx'; el.textContent='×'; el.title='クリックで削除'; if(mode!=='diag') el.style.display='none';
    el.addEventListener('click',ev=>{ev.stopPropagation(); SIM.pts.splice(i,1); renderSimPts();}); return new maplibregl.Marker({element:el}).setLngLat([p.x,p.y]).addTo(map); });
  $('sim-pts').textContent=SIM.pts.length?`通行止め地点 ${SIM.pts.length}件`:'';
  $('sim-run').disabled=!SIM.pts.length;
}
async function vMatrix(src,tgt,ex){
  const body={sources:src.map(p=>({lat:p.y,lon:p.x})),targets:tgt.map(p=>({lat:p.y,lon:p.x})),costing:'auto'};
  if(ex&&ex.length){ const D=0.0004; body.exclude_polygons=ex.map(b=>[[b.x-D,b.y-D],[b.x+D,b.y-D],[b.x,b.y+D],[b.x-D,b.y-D]]); }
  for(let a=0;a<3;a++){ try{ const r=await fetch(VALHALLA+'/sources_to_targets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(r.status===429){ await sleep(3000); continue; } const j=await r.json(); if(!j.sources_to_targets) return {err:j.error||r.status};
      return {m:j.sources_to_targets.map(row=>{ let best=null; for(const c of row){ if(c&&c.time!=null&&(best==null||c.time<best.t)) best={t:c.time,i:c.to_index}; } return best; })};
    }catch(e){ await sleep(1500); } }
  return {err:'経路サーバーに接続不可'};
}
async function runSim(){
  if(!SIM.pts.length) return; togglePick(false);
  const Rk=+$('sim-r').value, P=SIM.pts.slice(), out=$('sim-res');
  const ms=MESH.features.map(f=>f.properties).filter(p=>p.base_min!=null).map(p=>{const c=meshCenter(p.id); return {p,x:c[0],y:c[1],d:Math.min(...P.map(q=>kmBetween(c[0],c[1],q.x,q.y)))};})
    .filter(o=>o.d<=Rk).sort((a,b)=>a.d-b.d).slice(0,240).sort((a,b)=>Math.round(a.y*20)-Math.round(b.y*20)||a.x-b.x);
  if(!ms.length){ out.innerHTML='<div class="sumline">範囲内に対象集落なし</div>'; return; }
  const chunks=[]; for(let i=0;i<ms.length;i+=20) chunks.push(ms.slice(i,i+20));
  const my=++simSeq, res={}; let done=0, err=0;
  const prog=()=>{ out.innerHTML=`<div class="loading"><span class="spin"></span>${ms.length}集落を試算中</div><div class="prog"><i style="width:${Math.round(done/chunks.length*100)}%"></i></div>`; };
  prog();
  for(const ch of chunks){ if(my!==simSeq) return;
    const cx=ch.reduce((s,o)=>s+o.x,0)/ch.length, cy=ch.reduce((s,o)=>s+o.y,0)/ch.length;
    const tg=HOSP.features.map(f=>({x:f.geometry.coordinates[0],y:f.geometry.coordinates[1]})).map(h=>({...h,k:kmBetween(h.x,h.y,cx,cy)})).sort((a,b)=>a.k-b.k).slice(0,5);
    const a=await vMatrix(ch,tg,[]); await sleep(1100); const b=await vMatrix(ch,tg,P); await sleep(1100);
    if(a.m&&b.m) ch.forEach((o,j)=>{ if(a.m[j]) res[o.p.id]={p:o.p,base:a.m[j].t/60,sim:b.m[j]?b.m[j].t/60:null}; }); else err++;
    done++; prog(); }
  if(my!==simSeq) return;
  SIM.res=res; SIM.show=true; SIM.n=ms.length; SIM.err=err; SIM.P=P; recolor(); renderSimRes(); checkSavedRoutes(P,my);
}
function renderSimRes(){
  const A=Object.values(SIM.res).map(r=>({...r,e:r.sim==null?'none':r.sim-r.base})).filter(r=>r.e==='none'||r.e>=5);
  const none=A.filter(r=>r.e==='none'); const pop=A.reduce((s,r)=>s+r.p.pop,0), p65=A.reduce((s,r)=>s+r.p.p65,0);
  const top=A.sort((a,b)=>(b.e==='none'?1e9:b.e*b.p.pop)-(a.e==='none'?1e9:a.e*a.p.pop)).slice(0,10);
  const box=(v,l)=>`<div><div class="v">${v}</div><div class="l">${l}</div></div>`;
  $('sim-res').innerHTML=`<div class="kpi">${box(fmtPop(pop),'5分以上遅れる人')+box(fmtPop(p65),'うち65歳以上')+box(fmtPop(none.reduce((s,r)=>s+r.p.pop,0)),`到達不可（${none.length}集落）`)}</div>
    <div class="sumline">対象 ${SIM.n}集落中 ${A.length}集落で病院までの所要時間が5分以上増加${SIM.err?`・${SIM.err}区画は試算失敗`:''}</div>
    ${top.length?`<table style="margin-top:6px"><thead><tr><th>市町</th><th class="n">人口</th><th class="n">通常</th><th class="n">遅れ</th></tr></thead><tbody>${top.map(r=>`<tr class="click" data-id="${r.p.id}"><td>${esc(r.p.muni)}</td><td class="n">${fmtPop(r.p.pop)}</td><td class="n">${fmtMin(r.base)}</td><td class="n">${r.e==='none'?'<b style="color:#5b2a86">到達不可</b>':'+'+Math.round(r.e)+'分'}</td></tr>`).join('')}</tbody></table>`:''}
    <h3>保存済みルートへの影響</h3><div id="sim-routes" class="sub">確認中…</div>`;
  $('sim-res').querySelectorAll('tr.click').forEach(tr=>tr.onclick=()=>focusMesh(tr.dataset.id));
}
async function checkSavedRoutes(P,my){
  const L=(store('yamamichi_routes')||[]).slice(0,8), el=()=>$('sim-routes');
  if(!L.length){ if(el()) el().textContent='保存済みルートなし'; return; }
  const out=[];
  for(const r of L){ if(my!==simSeq) return;
    const pts=r.o.s.map(a=>({x:+a[0],y:+a[1]})); const seq=r.o.r?[...pts,pts[0]]:pts;
    const n=await vRoute(seq,[]); await sleep(300); if(n.err){ out.push(`<div>${esc(r.name)}：経路探索失敗</div>`); continue; }
    const idx=shapeIndex(n.shape); if(!P.some(q=>distM(idx,q.x,q.y)<=40)){ out.push(`<div>${esc(r.name)}：影響なし</div>`); continue; }
    const s=await vRoute(seq,P); await sleep(300);
    out.push(`<div><b style="color:var(--ink)">${esc(r.name)}</b>：${s.err?'<span class="late">到達不可</span>':`<span class="late">+${Math.round((s.time-n.time)/60)}分</span>（${(s.len-n.len>=0?'+':'')+(s.len-n.len).toFixed(1)} km）`}</div>`);
    if(el()) el().innerHTML=out.join('')+'<div>確認中…</div>'; }
  if(el()) el().innerHTML=out.join('');
}

// ===================== 共有・保存 =====================
const stateObj=()=>({w:purpose,d:$('date').value,t:$('dep').value,m:$('tmode').value,v:$('veh').value,r:$('ret').checked?1:0,s:filled().map(s=>[+s.x.toFixed(5),+s.y.toFixed(5),s.name,s.stay,s.want||''])});
async function shareLink(){
  const url=location.href.split('#')[0]+'#r='+encodeURIComponent(JSON.stringify(stateObj()));
  if(navigator.share&&isMobile()){ try{ await navigator.share({title:'やまみちカルテ',url}); return; }catch(e){} }
  copy(url,'共有リンクをコピー');
}
function loadState(o){
  if(!o||!Array.isArray(o.s)) return;
  purpose=PURPOSE[o.w]?o.w:Object.keys(PURPOSE)[0]; document.querySelectorAll('#purpose button').forEach(b=>b.classList.toggle('on',b.dataset.w===purpose));
  if(o.d) $('date').value=o.d; if(o.t) $('dep').value=o.t; $('ret').checked=!!o.r;
  $('tmode').value=o.m||PURPOSE[purpose].tmode||'dep'; if(o.v&&VEH[o.v]) $('veh').value=o.v;
  STOPS=o.s.map(a=>({x:+a[0],y:+a[1],name:String(a[2]||''),stay:+a[3]||0,want:a[4]||''})); if(STOPS.length<2) STOPS.push(blank(STOPS.length));
  refreshRegState(); setMode('nav'); stopsChanged();
  const f=filled(); if(f.length){ const b=new maplibregl.LngLatBounds([f[0].x,f[0].y],[f[0].x,f[0].y]); f.forEach(s=>b.extend([s.x,s.y])); map.fitBounds(b,{padding:fitPad(),maxZoom:13,duration:0}); }
}
function saveRoute(){
  const f=filled(); const name=prompt('ルート名',`${PURPOSE[purpose].label}　${f[1]?f[1].name:''}${f.length>2?'ほか':''}`); if(!name) return;
  const L=store('yamamichi_routes')||[]; const o=stateObj(); delete o.d;
  L.unshift({name,o}); store('yamamichi_routes',L.slice(0,20)); renderSaved(); toast('保存完了');
}
function renderSaved(){
  const L=store('yamamichi_routes')||[];
  $('savedwrap').classList.toggle('hidden',!L.length);
  $('saved').innerHTML=L.map((r,i)=>`<div>${ICON.save}<span data-i="${i}" data-a="load">${esc(r.name)}</span><button class="iconbtn" data-i="${i}" data-a="del" style="width:28px;height:28px" aria-label="削除">${ICON.close}</button></div>`).join('');
  $('saved').querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{const L=store('yamamichi_routes')||[]; const r=L[+b.dataset.i]; if(!r) return; if(b.dataset.a==='load') loadState({...r.o,d:$('date').value}); else {L.splice(+b.dataset.i,1); store('yamamichi_routes',L); renderSaved();}});
}

// ===================== サンプル =====================
function meshCenter(id){const f=MESH.features.find(f=>String(f.properties.id)===String(id)); if(!f) return null; const c=f.geometry.coordinates[0]; return [(c[0][0]+c[2][0])/2,(c[0][1]+c[2][1])/2];}
const hospAt=name=>{const f=HOSP.features.find(f=>f.properties.name.includes(name)); return f&&f.geometry.coordinates;};
function demo(kind){
  if(kind===1){ const h=hospAt('西城市民病院'); if(!h) return;
    loadState({w:'visit',d:ymd(new Date()),t:'09:00',r:1,s:[[h[0],h[1],'庄原市立西城市民病院',0],...['52333062','52333072','52333082'].map((id,k)=>{const c=meshCenter(id);return [c[0],c[1],`訪問先${k+1}（庄原市西城町）`,30,['09:30','10:15',''][k]];})]}); }
  else { const h=hospAt('北広島病院'); if(!h) return; const y=new Date().getFullYear();
    const ids=['52321428','52321406','52321438','52321417','52321419'];   // 登録順は回り道になる順
    loadState({w:'delivery',d:`${y}-12-15`,t:'09:30',r:1,s:[[h[0],h[1],'配送拠点（北広島町）',0],...ids.map((id,k)=>{const c=meshCenter(id);return [c[0],c[1],`配達先${String.fromCharCode(65+k)}（安芸高田市）`,5,k===1?'10:00':''];})]}); }
}

// ===================== 地域診断 =====================
function extraOf(p,s){ if(s==='base') return null; const v=p[s+'_min']; if(p[s+'_state']==='none') return 'none'; if(v==null) return null; const d=v-p.base_min; return d>=5?d:null; }
function colorOf(p){
  if(SIM.show&&SIM.res){ const r=SIM.res[p.id]; if(!r) return COLORS.fade; const e=r.sim==null?'none':r.sim-r.base; if(e==='none') return COLORS.none; if(e<5) return COLORS.fade; return e>=30?COLORS.c3:e>=15?COLORS.c2:COLORS.c1; }
  if(scenario==='base'){ const b=p.base_min; if(b==null) return COLORS.ok; return b>=45?COLORS.c3:b>=30?COLORS.c2:b>=15?COLORS.c1:COLORS.ok; }
  const e=extraOf(p,scenario); if(e==='none') return COLORS.none; if(e==null) return COLORS.fade; return e>=30?COLORS.c3:e>=15?COLORS.c2:COLORS.c1;
}
function legend(){
  const sim=SIM.show&&SIM.res, base=scenario==='base'&&!sim;
  const items = base ? [[COLORS.ok,'15分未満'],[COLORS.c1,'15〜30分'],[COLORS.c2,'30〜45分'],[COLORS.c3,'45分以上']]
    : [[COLORS.fade,'遅れなし'],[COLORS.c1,'5〜15分'],[COLORS.c2,'15〜30分'],[COLORS.c3,'30分以上'],[COLORS.none,'病院に行けない']];
  const title = sim ? '影響試算：病院までの遅れ' : base ? '通常時の病院までの所要時間' : `${WHEN[scenario]}の病院までの遅れ（通常時との差）`;
  $('legend').innerHTML=`<div class="lgt">${title}</div>`+items.map(([c,t])=>`<span><i class="sw" style="background:${c}"></i>${t}</span>`).join('');
}
function recolor(){ MESH.features.forEach(f=>f.properties._c=colorOf(f.properties)); map.getSource('mesh').setData(MESH); legend(); kpi(); rank(); muni(); }
const affected=()=>MESH.features.map(f=>f.properties).filter(p=>extraOf(p,scenario)!=null);
function kpi(){
  const box=(v,l)=>`<div><div class="v">${v}</div><div class="l">${l}</div></div>`;
  if(scenario==='base'){ const ps=MESH.features.map(f=>f.properties).filter(p=>p.base_min!=null); const far=ps.filter(p=>p.base_min>=30);
    $('kpi').innerHTML=box(fmtPop(ps.reduce((s,p)=>s+p.pop,0)),'対象人口')+box(fmtPop(far.reduce((s,p)=>s+p.pop,0)),'病院まで30分以上')+box(fmtPop(far.reduce((s,p)=>s+p.p65,0)),'うち65歳以上'); return; }
  const a=affected(), none=a.filter(p=>extraOf(p,scenario)==='none');
  $('kpi').innerHTML=box(fmtPop(a.reduce((s,p)=>s+p.pop,0)),'5分以上遅れる人')+box(fmtPop(a.reduce((s,p)=>s+p.p65,0)),'うち65歳以上')+box(fmtPop(none.reduce((s,p)=>s+p.pop,0)),'病院に行けない人');
}
const score=p=>{const e=extraOf(p,scenario); if(e==null) return -1; return e==='none'?1e9+p.pop:p.pop*e;};
function rank(){
  const tb=document.querySelector('#rank tbody'); if(!tb) return;
  $('rank-h').textContent=scenario==='base'?'病院まで遠い集落（上位20）':`${WHEN[scenario]}に遅れが大きい集落（上位20）`;
  document.querySelector('#rank thead').innerHTML=scenario==='base'?'<tr><th>市町</th><th class="n">人口</th><th class="n">所要時間</th></tr>':'<tr><th>市町</th><th class="n">人口</th><th class="n">通常</th><th class="n">遅れ</th></tr>';
  if(scenario==='base'){ const ps=MESH.features.map(f=>f.properties).filter(p=>p.base_min!=null).sort((a,b)=>b.base_min*b.pop-a.base_min*a.pop).slice(0,20);
    tb.innerHTML=ps.map(p=>`<tr class="click" data-id="${p.id}"><td>${p.muni}</td><td class="n">${fmtPop(p.pop)}</td><td class="n">${fmtMin(p.base_min)}</td></tr>`).join(''); }
  else { const ps=affected().sort((a,b)=>score(b)-score(a)).slice(0,20);
    tb.innerHTML=ps.map(p=>{const e=extraOf(p,scenario); return `<tr class="click" data-id="${p.id}"><td>${p.muni}</td><td class="n">${fmtPop(p.pop)}</td><td class="n">${fmtMin(p.base_min)}</td><td class="n">${e==='none'?'<b style="color:#5b2a86">行けない</b>':'+'+Math.round(e)+'分'}</td></tr>`}).join('')||'<tr><td colspan="4" class="sub">該当なし</td></tr>'; }
  tb.querySelectorAll('tr.click').forEach(tr=>tr.onclick=()=>focusMesh(tr.dataset.id));
}
function muni(){
  const g={}; for(const p of affected()){ const m=g[p.muni]||(g[p.muni]={pop:0,none:0,n:0}); m.pop+=p.pop; m.n++; if(extraOf(p,scenario)==='none') m.none+=p.pop; }
  const rows=Object.entries(g).sort((a,b)=>b[1].pop-a[1].pop);
  const mt=document.querySelector('#muni tbody'); if(!mt) return;
  $('muni-wrap').classList.toggle('hidden',scenario==='base');
  mt.innerHTML = scenario==='base' ? '<tr><td colspan="4" class="sub">冬期・大雨・工事で表示</td></tr>'
   : rows.map(([k,v])=>`<tr><td>${k}</td><td class="n">${fmtPop(v.pop)}</td><td class="n">${fmtPop(v.none)}</td><td class="n">${v.n}</td></tr>`).join('')||'<tr><td colspan="4" class="sub">該当なし</td></tr>';
}
function karte(p){
  KARTE=p;
  const row=s=>{const st=p[s+'_state'],v=p[s+'_min'],e=extraOf(p,s); const txt=st==='none'?'<b style="color:#5b2a86">病院に行けない</b>':(v==null||e==null?'遅れなし':`${fmtMin(v)}（+${Math.round(e)}分）`); return `<tr><th>${S_LABEL[s]}</th><td>${txt}</td></tr>`;};
  $('karte').innerHTML=`<div class="karte"><div class="hd"><div><b>集落カルテ</b><div class="sub">${esc(p.muni)}・メッシュ${esc(p.id)}</div></div><button class="iconbtn" id="karte-x" style="margin-left:auto" aria-label="閉じる">${ICON.close}</button></div>
    <table style="margin-top:6px"><tr><th>人口</th><td>${fmtPop(p.pop)}人（65歳以上 ${fmtPop(p.p65)}人）</td></tr><tr><th>最寄病院</th><td>${esc(p.hosp||'—')}</td></tr><tr><th>通常</th><td>${fmtMin(p.base_min)}（${p.base_km!=null&&p.base_km!=='null'?(+p.base_km).toFixed(1)+' km':'—'}）</td></tr>${row('winter')}${row('rain')}${row('work')}</table>
    <button class="btn" id="tonav">${ICON.pin}経由地に追加</button></div>`;
  $('karte-x').onclick=()=>{$('karte').innerHTML='';KARTE=null;};
  $('tonav').onclick=()=>{const c=meshCenter(p.id); if(!c) return; addViaAt(c[0],c[1],`${p.muni}（メッシュ${p.id}）`); setMode('nav'); toast(STOPS[0].x==null?'経由地に追加・出発地を設定してください':'経由地に追加');};
  if(isMobile()&&sheetState==='peek') setSheet('half');
}
function focusMesh(id){ const f=MESH.features.find(f=>String(f.properties.id)===String(id)); if(!f) return; map.flyTo({center:meshCenter(id),zoom:11.5}); karte(f.properties); }

// ===================== 規制情報 =====================
function regsList(){
  if(!REGS) return;
  const q=z2h($('q').value||''), only=$('onlyact').checked;
  const F=REGS.features.filter(f=>{const p=f.properties; if(regcat!=='all'&&p.cat!==regcat) return false; if(only&&!p._act) return false; return !q||z2h(p.name).includes(q);})
    .sort((a,b)=>b.properties._act-a.properties._act);
  $('reglist').innerHTML=F.length?F.map(f=>{const p=f.properties, heavy=p.cat==='work'&&isHeavyOnly(p); return `<div class="reg" data-rid="${p.rid}"><span>${roadBadge(p.name)}</span><span class="tag ${p._act?'r':(heavy?'a':'g')}">${p._act?'通行不可':(heavy?'大型規制':'通行可')}</span><span class="d">${CAT[p.cat]}・${esc(periodText(p))}${p.cat==='work'&&p.kind&&p.kind!=='通行止め'?'・'+esc(p.kind):''}</span></div>`;}).join(''):'<div class="sub" style="padding:12px 0">該当なし</div>';
  $('reglist').querySelectorAll('.reg').forEach(d=>d.onclick=()=>{const f=REGS.features[+d.dataset.rid]; map.flyTo({center:f.geometry.coordinates,zoom:13.5}); regPopup(f.properties,f.geometry.coordinates); if(isMobile()) setSheet('peek');});
  $('regstamp').textContent=`${md(selDate())}基準・${(REGS.updated||'—').replace(/（.*$/,'')}時点`;
}
function regPopup(p,ll){
  const pop=new maplibregl.Popup({maxWidth:'280px'}).setLngLat(ll).setHTML(`<div class="pop"><div class="nm">${roadBadge(p.name)}</div><div class="d">${CAT[p.cat]}・${esc(periodText(p))}${p.cat==='work'&&p.kind?'<br>'+esc(p.kind):''}</div><span class="tag ${+p._act?'r':'g'}" style="margin-top:8px">${+p._act?'運行日 通行不可':'運行日 通行可'}</span>${SV!=='delivery'?'<div class="bt"><button id="rp-sim">影響試算に追加</button></div>':''}</div>`).addTo(map);
  if(SV!=='delivery') $('rp-sim').onclick=()=>{ const f=REGS.features[+p.rid]; pop.remove(); if(!f) return; setMode('diag'); addSimPoint(f.geometry.coordinates[0],f.geometry.coordinates[1]); toast('影響試算の通行止め地点に追加'); };
}

// ===================== 画面モード・ボトムシート =====================
function setMode(m){
  mode=m;
  document.querySelectorAll('.modes button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  ['nav','diag','now'].forEach(k=>$('pane-'+k).classList.toggle('hidden',k!==m));
  applyOverlays();
  MARKERS.forEach(mk=>mk.getElement().style.display=m==='diag'?'none':'');
  SIM.marks.forEach(mk=>mk.getElement().style.display=m==='diag'?'':'none');
  if(m!=='diag'&&SIM.picking) togglePick(false);
  if(isMobile()&&sheetState==='peek') setSheet('half');
  $('pbody').scrollTop=0;
}
let sheetState='half';
const sheetH=s=>s==='peek'?150:s==='full'?innerHeight-56:Math.round(innerHeight*0.46);
function setSheet(s){ sheetState=s; if(isMobile()) $('panel').style.setProperty('--sheet',sheetH(s)+'px'); }
(function sheetDrag(){
  const P=$('panel'); let y0=0,h0=0,drag=false,moved=false;
  const down=e=>{ if(!isMobile()||e.target.closest('button,a,input,select')) return; drag=true; moved=false; y0=e.clientY; h0=P.offsetHeight; P.classList.add('drag'); e.currentTarget.setPointerCapture(e.pointerId); };
  const move=e=>{ if(!drag) return; const dy=e.clientY-y0; if(Math.abs(dy)>4) moved=true; P.style.setProperty('--sheet',Math.max(110,Math.min(innerHeight-40,h0-dy))+'px'); };
  const up=()=>{ if(!drag) return; drag=false; P.classList.remove('drag');
    if(!moved){ setSheet(sheetState==='peek'?'half':sheetState==='half'?'full':'peek'); return; }
    const h=P.offsetHeight; let best='peek'; for(const o of ['peek','half','full']) if(Math.abs(sheetH(o)-h)<Math.abs(sheetH(best)-h)) best=o; setSheet(best); };
  const handle=$('grab');
  handle.addEventListener('pointerdown',down);
  handle.addEventListener('pointermove',move);
  handle.addEventListener('pointerup',up);
  handle.addEventListener('pointercancel',up);
  addEventListener('resize',()=>setSheet(sheetState));
})();

// ===================== 地図 =====================
const HIRO_BOUNDS=[[131.55,33.7],[133.95,35.45]];
const map=new maplibregl.Map({container:'map',style:{version:8,sources:{},layers:[]},center:[132.75,34.6],zoom:8.4,minZoom:7.4,maxBounds:HIRO_BOUNDS,attributionControl:{compact:true},preserveDrawingBuffer:true});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
map.addControl(new maplibregl.GeolocateControl({positionOptions:{enableHighAccuracy:true}}),'top-right');
// 地図記号（病院・診療所・通行止め）をキャンバスで描く
function addIcons(){
  const mk=(id,s,draw)=>{ if(map.hasImage(id)) return; const k=2, c=document.createElement('canvas'); c.width=c.height=s*k; const g=c.getContext('2d'); g.scale(k,k); draw(g,s);
    map.addImage(id,{width:s*k,height:s*k,data:new Uint8Array(g.getImageData(0,0,s*k,s*k).data.buffer)},{pixelRatio:k}); };
  const rr=(g,x,y,w,h,r)=>{ g.beginPath(); g.moveTo(x+r,y); g.arcTo(x+w,y,x+w,y+h,r); g.arcTo(x+w,y+h,x,y+h,r); g.arcTo(x,y+h,x,y,r); g.arcTo(x,y,x+w,y,r); g.closePath(); };
  mk('i-hosp',22,(g,s)=>{ rr(g,2,2,s-4,s-4,3); g.fillStyle='#0b7a55'; g.fill(); g.lineWidth=2; g.strokeStyle='#fff'; g.stroke(); g.fillStyle='#fff'; g.fillRect(s/2-2,6,4,s-12); g.fillRect(6,s/2-2,s-12,4); });
  mk('i-clinic',18,(g,s)=>{ g.beginPath(); g.arc(s/2,s/2,s/2-2,0,Math.PI*2); g.fillStyle='#fff'; g.fill(); g.lineWidth=2.5; g.strokeStyle='#0b7a55'; g.stroke(); g.fillStyle='#0b7a55'; g.fillRect(s/2-1.25,5,2.5,s-10); g.fillRect(5,s/2-1.25,s-10,2.5); });
  mk('i-noentry',22,(g,s)=>{ g.beginPath(); g.arc(s/2,s/2,s/2-1.5,0,Math.PI*2); g.fillStyle='#c8102e'; g.fill(); g.lineWidth=2; g.strokeStyle='#fff'; g.stroke(); g.fillStyle='#fff'; g.fillRect(5,s/2-2,s-10,4); });
}
function setBase(id){
  const b=BASES.find(x=>x.id===id)||BASES[0]; MAPSET.base=b.id; store('yk_map',MAPSET);
  if(map.getLayer('base')) map.removeLayer('base'); if(map.getSource('base')) map.removeSource('base');
  map.addSource('base',{type:'raster',tiles:[b.tiles],tileSize:256,maxzoom:b.max,attribution:b.attr});
  const first=map.getStyle().layers.find(l=>l.id!=='base');
  map.addLayer({id:'base',type:'raster',source:'base',paint:b.paint||{}},first?first.id:undefined);
  document.querySelectorAll('.base').forEach(el=>el.classList.toggle('on',el.dataset.id===b.id));
  if(map.getLayer('rt-casing')) map.setPaintProperty('rt-casing','line-color',b.id==='dark'||b.id==='photo'?(SV==='delivery'?'#f5c400':'#0b3d91'):CASING);
  map.getContainer().style.background=b.id==='dark'?'#202124':'';
}
function applyOverlays(){
  const vis=(l,v)=>map.getLayer(l)&&map.setLayoutProperty(l,'visibility',v?'visible':'none');
  vis('mesh',SV!=='delivery'&&(mode==='diag'||MAPSET.mesh)); vis('hill',MAPSET.hill);
  vis('regs',MAPSET.regs||mode==='now'); vis('regs-x',MAPSET.regs||mode==='now'); vis('rlines',MAPSET.regs||mode==='now'); vis('hosp',SV!=='delivery'&&MAPSET.hosp); vis('fac',MAPSET.fac); vis('fac-clinic',SV!=='delivery'&&MAPSET.fac); vis('places',MAPSET.places);
  $('ov-fac').checked=MAPSET.fac; $('ov-places').checked=MAPSET.places;
  ['rt-today','rt-normal','rt-casing','blocked'].forEach(l=>vis(l,mode!=='diag'));
  $('ov-regs').checked=MAPSET.regs; $('ov-hosp').checked=MAPSET.hosp; $('ov-hill').checked=MAPSET.hill; $('ov-mesh').checked=MAPSET.mesh;
}
const visible=l=>map.getLayer(l)&&map.getLayoutProperty(l,'visibility')!=='none';
$('bases').innerHTML=BASES.map(b=>`<button class="base" data-id="${b.id}"><div class="th" style="background-image:url('${b.tiles.replace('{z}',THUMB[0]).replace('{x}',THUMB[1]).replace('{y}',THUMB[2])}');${b.css||''}"></div>${b.name}</button>`).join('');
document.querySelectorAll('.base').forEach(el=>el.onclick=()=>setBase(el.dataset.id));
[['ov-regs','regs'],['ov-hosp','hosp'],['ov-hill','hill'],['ov-mesh','mesh'],['ov-fac','fac'],['ov-places','places']].forEach(([id,k])=>$(id).onchange=()=>{MAPSET[k]=$(id).checked; store('yk_map',MAPSET); applyOverlays();});
$('btn-layers').onclick=()=>{ $('layercard').classList.toggle('hidden'); $('btn-layers').classList.toggle('on',!$('layercard').classList.contains('hidden')); };
$('layer-close').onclick=()=>{ $('layercard').classList.add('hidden'); $('btn-layers').classList.remove('on'); };

map.on('load', async ()=>{
  [MESH,REGS,HOSP]=await Promise.all(['data/meshes.geojson','data/regs.geojson','data/hospitals.geojson'].map(u=>fetch(u).then(r=>r.json())));
  LINES=await fetch('data/reg_lines.geojson').then(r=>r.ok?r.json():null).catch(()=>null);
  FAC=await fetch('data/facilities.geojson').then(r=>r.ok?r.json():null).catch(()=>null);
  REGS.features.forEach((f,i)=>{ if(f.properties.rid==null) f.properties.rid=i; });
  if(LINES){ LINES.dense={}; LINES.features.forEach(f=>{const g=f.geometry; LINES.dense[f.properties.rid]=densify(g.type==='LineString'?[g.coordinates]:g.coordinates);}); }
  MESH.features.forEach(f=>f.properties._c=colorOf(f.properties));
  MIDX=new Map(MESH.features.map(f=>[String(f.properties.id),f.properties]));
  const fc={type:'FeatureCollection',features:[]};
  map.addSource('hill',{type:'raster',tiles:['https://cyberjapandata.gsi.go.jp/xyz/hillshademap/{z}/{x}/{y}.png'],tileSize:256,maxzoom:16,attribution:GSI});
  map.addLayer({id:'hill',type:'raster',source:'hill',paint:{'raster-opacity':0.35}});
  const PREF=await fetch('data/pref.geojson').then(r=>r.ok?r.json():null).catch(()=>null);
  if(PREF){ addOverviewMap(map,PREF,$('panel')); map.addSource('pref',{type:'geojson',data:PREF});
    map.addLayer({id:'pref-mask',type:'fill',source:'pref',filter:['==',['get','k'],'mask'],paint:{'fill-color':'#dde1e6','fill-opacity':0.88}});
    map.addLayer({id:'pref-line',type:'line',source:'pref',filter:['==',['get','k'],'line'],paint:{'line-color':'#3f4752','line-width':1.6}}); }
  map.addSource('mesh',{type:'geojson',data:MESH});
  map.addLayer({id:'mesh',type:'fill',source:'mesh',paint:{'fill-color':['get','_c'],'fill-opacity':0.62,'fill-outline-color':'rgba(0,0,0,0.08)'}});
  map.addSource('rt-normal',{type:'geojson',data:fc}); map.addSource('rt-today',{type:'geojson',data:fc}); map.addSource('blocked',{type:'geojson',data:fc});
  map.addLayer({id:'rt-normal',type:'line',source:'rt-normal',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#80868b','line-width':4,'line-dasharray':[1,1.6],'line-opacity':0.9}});
  map.addLayer({id:'rt-casing',type:'line',source:'rt-today',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':CASING,'line-width':9}});
  map.addLayer({id:'rt-today',type:'line',source:'rt-today',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':ROUTE_COLOR,'line-width':6}});
  addIcons();
  const catColor=['match',['get','cat'],'winter','#4f6fae','snow','#7a5ea8','rain','#1f8fb3','work','#c26a00','#888'];
  const act=['==',['get','_act'],1];
  if(LINES){ map.addSource('rlines',{type:'geojson',data:LINES}); map.addLayer({id:'rlines',type:'line',source:'rlines',paint:{'line-color':['case',act,'#c8102e',catColor],'line-width':['case',act,4,2],'line-opacity':['case',act,0.9,0.45]}}); }
  map.addSource('regs',{type:'geojson',data:REGS});
  map.addLayer({id:'regs',type:'circle',source:'regs',filter:['!=',['get','_act'],1],paint:{'circle-radius':['interpolate',['linear'],['zoom'],8,2.5,13,5],'circle-stroke-width':1,'circle-stroke-color':'#fff','circle-color':catColor,'circle-opacity':0.8}});
  map.addLayer({id:'regs-x',type:'symbol',source:'regs',filter:['==',['get','_act'],1],layout:{'icon-image':'i-noentry','icon-size':['interpolate',['linear'],['zoom'],7,0.6,12,0.9,15,1.1],'icon-allow-overlap':true}});
  map.addLayer({id:'blocked',type:'circle',source:'blocked',paint:{'circle-radius':13,'circle-color':'rgba(255,255,255,0.7)','circle-stroke-color':'#c8102e','circle-stroke-width':4}});
  map.addSource('hosp',{type:'geojson',data:HOSP});
  map.addLayer({id:'hosp',type:'symbol',source:'hosp',layout:{'icon-image':'i-hosp','icon-size':['interpolate',['linear'],['zoom'],7,0.5,11,0.8,14,1],'icon-allow-overlap':true}});
  if(FAC){ map.addSource('fac',{type:'geojson',data:FAC});
    map.addLayer({id:'fac',type:'circle',source:'fac',minzoom:10,filter:['!=',['get','k'],'clinic'],paint:{'circle-radius':['interpolate',['linear'],['zoom'],10,2.5,14,5],'circle-color':['match',['get','k'],'office','#5f6368','post','#9a6b3f','#888'],'circle-stroke-color':'#fff','circle-stroke-width':1.5}},'hosp');
    map.addLayer({id:'fac-clinic',type:'symbol',source:'fac',minzoom:10,filter:['==',['get','k'],'clinic'],layout:{'icon-image':'i-clinic','icon-size':['interpolate',['linear'],['zoom'],10,0.55,14,0.9],'icon-allow-overlap':true}},'hosp'); }
  map.addSource('places',{type:'geojson',data:placesFC()});
  map.addLayer({id:'places',type:'circle',source:'places',paint:{'circle-radius':6,'circle-color':'#6b3fa0','circle-stroke-color':'#fff','circle-stroke-width':2}});
  setBase(MAPSET.base); applyOverlays();

  map.on('click',async e=>{
    if(SIM.picking&&mode==='diag'){ addSimPoint(e.lngLat.lng,e.lngLat.lat); return; }
    $('layercard').classList.add('hidden'); $('btn-layers').classList.remove('on');
    const near=[[e.point.x-7,e.point.y-7],[e.point.x+7,e.point.y+7]];
    const rl=['regs','regs-x'].filter(visible); const rf=rl.length?map.queryRenderedFeatures(near,{layers:rl}):[];
    if(rf.length){ regPopup(rf[0].properties,rf[0].geometry.coordinates); return; }
    const lf=visible('rlines')?map.queryRenderedFeatures(near,{layers:['rlines']}):[];
    if(lf.length){ const f=REGS.features[lf[0].properties.rid]; if(f){ regPopup(f.properties,[e.lngLat.lng,e.lngLat.lat]); return; } }
    if(mode==='diag'){ const mf=map.queryRenderedFeatures(e.point,{layers:['mesh']}); if(mf.length) karte(mf[0].properties); return; }
    const lays=['places','hosp','fac','fac-clinic'].filter(visible);
    const poi=lays.length?map.queryRenderedFeatures(near,{layers:lays})[0]:null;
    const ll=poi?{lng:poi.geometry.coordinates[0],lat:poi.geometry.coordinates[1]}:e.lngLat;
    let name=poi?(poi.properties.n||poi.properties.name):null;
    const isPlace=poi&&poi.layer.id==='places';
    const kind=poi?(isPlace?'登録地点':poi.layer.id==='hosp'?'病院':FKIND[poi.properties.k]+(poi.properties.a?'・'+poi.properties.a:'')):'';
    const pop=new maplibregl.Popup({maxWidth:'270px'}).setLngLat(ll).setHTML(`<div class="pop"><div class="nm" id="pp-nm">${name?esc(name):'住所取得中…'}</div>${kind?`<div class="d">${esc(kind)}</div>`:''}<div class="bt"><button id="pp-s">${SV==='delivery'?'配送拠点':'出発地'}に設定</button><button class="p" id="pp-v">経由地に追加</button></div><div class="bt" style="margin-top:6px"><button id="pp-r">${isPlace?'登録解除':ICON.star.replace('class="i s"','class="i s" style="width:13px;height:13px;vertical-align:-2px"')+' 地点登録'}</button></div></div>`).addTo(map);
    const set=fn=>{pop.remove(); if(mode!=='nav') setMode('nav'); fn();};
    $('pp-s').onclick=()=>set(()=>setStop(0,ll.lng,ll.lat,name||(SV==='delivery'?'配送拠点':'出発地')));
    $('pp-v').onclick=()=>set(()=>addViaAt(ll.lng,ll.lat,name));
    $('pp-r').onclick=()=>{ pop.remove();
      if(isPlace){ PLACES.splice(+poi.properties.i,1); savePlaces(); toast('登録解除'); return; }
      const n=prompt('登録名（例：〇〇集会所）',name||''); if(!n) return;
      PLACES.push({n:n.trim(),x:+(+ll.lng).toFixed(6),y:+(+ll.lat).toFixed(6)}); savePlaces(); toast('地点登録完了'); };
    if(!name){ name=await placeName(ll.lng,ll.lat); const el=$('pp-nm'); if(el) el.textContent=name||'指定地点'; }
  });
  ['regs','regs-x','hosp','mesh','places',...(FAC?['fac','fac-clinic']:[]),...(LINES?['rlines']:[])].forEach(l=>{map.on('mouseenter',l,()=>map.getCanvas().style.cursor='pointer');map.on('mouseleave',l,()=>map.getCanvas().style.cursor='');});
  $('about-stamp').textContent=`規制情報：${(REGS.updated||'—').replace(/（.*$/,'')}時点${LINES?'':'（区間中央で判定）'}`;
  refreshRegState(); recolor(); renderSaved(); renderStops(); renderExtra(); scheduleRoute();
  const h=location.hash.match(/r=([^&]+)/); if(h){ try{loadState(JSON.parse(decodeURIComponent(h[1])));}catch(e){} }
  const mm=location.hash.match(/mode=(diag|now)/); if(mm&&!(SV==='delivery'&&mm[1]==='diag')) setMode(mm[1]);
});

// ===================== 操作 =====================
$('date').value=ymd(new Date());
resetStops();
function condChanged(){ refreshRegState(); renderExtra(); scheduleRoute(200); }
$('date').onchange=condChanged;
$('dep').onchange=$('tmode').onchange=()=>{ if(RESULT&&!RESULT.fatal){ RESULT.dep=$('dep').value; RESULT.tmode=$('tmode').value; renderResult(RESULT);} };
$('veh').onchange=condChanged;
['rain','snow'].forEach(k=>$('c-'+k).onclick=()=>{flags[k]=!flags[k]; $('c-'+k).classList.toggle('on',flags[k]); $('c-'+k).setAttribute('aria-pressed',flags[k]); condChanged();});
document.querySelectorAll('#purpose button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#purpose button').forEach(x=>x.classList.remove('on'));b.classList.add('on');purpose=b.dataset.w;
  STOPS.forEach((s,i)=>{ if(i) s.stay=PURPOSE[purpose].stay; }); $('tmode').value=PURPOSE[purpose].tmode||'dep'; $('dep').value=purpose==='ride'?'10:00':'09:00'; stopsChanged();});
// 古い共有リンク（入口ページ経由）にも対応
document.title=document.title;
document.querySelectorAll('#scenario button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#scenario button').forEach(x=>x.classList.remove('on'));b.classList.add('on');scenario=b.dataset.s;SIM.show=false;recolor(); if(KARTE) karte(KARTE);});
document.querySelectorAll('#regcat button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#regcat button').forEach(x=>x.classList.remove('on'));b.classList.add('on');regcat=b.dataset.c;regsList();});
document.querySelectorAll('.modes button').forEach(b=>b.onclick=()=>setMode(b.dataset.m));
$('q').oninput=regsList; $('onlyact').onchange=regsList;
$('add-wp').onclick=()=>{STOPS.push(blank(STOPS.length)); renderStops(); const ins=$('wp').querySelectorAll('input'); ins[ins.length-1].focus();};
$('ret').onchange=()=>scheduleRoute(100);
$('clear-wp').onclick=()=>{resetStops(); stopsChanged();};
$('demo1').onclick=()=>demo(1); $('demo2').onclick=()=>demo(2);
$('bulk-go').onclick=bulkAdd;
document.querySelectorAll('#order button').forEach(b=>{ b.classList.toggle('on',b.dataset.o===ORDER); b.onclick=()=>{ ORDER=b.dataset.o; store('yk_order',ORDER); document.querySelectorAll('#order button').forEach(x=>x.classList.toggle('on',x===b)); $('wp').classList.toggle('auto',ORDER==='auto'); scheduleRoute(100); }; });
$('wp').classList.toggle('auto',SV==='delivery'&&ORDER==='auto');
$('sim-pick').onclick=()=>togglePick(!SIM.picking);
$('sim-run').onclick=runSim;
$('sim-clear').onclick=()=>{ simSeq++; SIM.pts=[]; SIM.res=null; SIM.show=false; togglePick(false); renderSimPts(); $('sim-res').innerHTML=''; recolor(); };
$('btn-info').onclick=()=>$('about').classList.remove('hidden');
$('about-close').onclick=()=>$('about').classList.add('hidden');
$('about').onclick=e=>{ if(e.target.id==='about') $('about').classList.add('hidden'); };
setSheet('half');
