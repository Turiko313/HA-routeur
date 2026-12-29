import './clients.js?v=2.2.0';
const labels={}
function stations(raw){
 return String(raw||'').split(/\r?\n/).filter(s=>s.trim()).map(line=>{
  const match=line.match(/([-−]\d{1,3}|0)\s*dBm\s*$/i)
  const id=(match?line.slice(0,match.index):line).replace(/[^a-zA-Z0-9._-]+$/g,'').trim()
  const name=labels[id.toLowerCase()]||id.replace(/[-_]+/g,' ').replace(/^./,s=>s.toUpperCase())||'Station sans nom'
  const val=match?Number(match[1].replace('−','-')):NaN
  const db=val<0&&val>-127?val:null
  return {name,db,id:id.toLowerCase()}
 }).sort((a,b)=>(a.db??1)-(b.db??1)||a.name.localeCompare(b.name,'fr',{numeric:true}))
}
const style=`
:host{display:block;overflow:auto;height:100%;container-type:inline-size;color:var(--primary-text-color,#e4e9ef);font:400 14px/1.4 var(--primary-font-family,system-ui);--muted:var(--secondary-text-color,#aab4c2);--edge:color-mix(in srgb,currentColor 11%,transparent);--tile:var(--ha-card-background,var(--card-background-color,#1b2028));--green:#148469;--blue:#2172bc;--amber:#a5650a;--red:#c43939}
:host([dark]){--green:#5dd7ac;--blue:#80bcff;--amber:#f6bf66;--red:#ff8783}
*{box-sizing:border-box}
main{max-width:1440px;margin:auto;padding:20px;display:grid;gap:14px;min-width:0}
header,.title,.line,.status,.alert,.quality,.value{display:flex;align-items:center;gap:9px}
header,.title,.line{justify-content:space-between}
header{flex-wrap:wrap;padding:0 2px 3px}
h1,h2,p{margin:0}h1{font-size:23px;letter-spacing:-.6px}h2{font-size:17px;font-weight:600}
small,.sub,.status{font-size:13px;color:var(--muted)}
.status{font-weight:600;color:var(--green)}.bad{color:var(--red)}.quiet{color:var(--muted)}
.dot{height:8px;width:8px;border-radius:100%;background:currentColor;flex:none}
.metrics,.summary,.bands{display:grid;gap:14px;grid-template-columns:repeat(4,minmax(0,1fr))}
.summary{grid-template-columns:1fr 1fr 1.65fr}.bands{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}
.box{background:var(--tile);border:1px solid var(--edge);border-radius:16px;min-width:0;padding:16px 18px}
button{color:inherit;background:none;font:inherit;cursor:pointer;border:none;padding:0;text-align:left;touch-action:manipulation}
button:hover{background-color:color-mix(in srgb,var(--blue) 8%,var(--tile))}
button:focus-visible{outline:2px solid var(--blue);outline-offset:1px}
ha-icon{--mdc-icon-size:20px;color:var(--blue)}
.value{margin-top:7px;gap:6px;align-items:baseline;font-variant-numeric:tabular-nums}
.value b{font-size:25px;letter-spacing:-.6px;font-weight:600}
.title{padding-bottom:10px}.line{width:100%;min-height:35px;font-size:13px;border-top:1px solid var(--edge)}
.line b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums}
.line.port{display:grid;grid-template-columns:1fr auto;gap:3px 8px;padding:8px 0}
.port small{grid-column:1/-1;overflow-wrap:anywhere;font-size:12px}
.port small:empty{display:none}
.port b.status:before{content:"";width:7px;height:7px;background:currentColor;border-radius:50%}
.port b.slow{color:var(--amber)}
.traffic{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding-bottom:10px}
.traffic[hidden],.alert[hidden]{display:none}
.traffic button{min-width:0;border-radius:8px;padding:7px 4px;background:color-mix(in srgb,var(--muted) 8%,transparent);text-align:center;overflow-wrap:anywhere}
.traffic button:hover{background:color-mix(in srgb,var(--blue) 14%,transparent)}
.traffic small{display:block;font-size:11px;line-height:1.3}
.traffic strong{font-size:13px;font-variant-numeric:tabular-nums;display:block;margin-top:3px}
.traffic button:first-child strong{color:var(--blue)}
.traffic button:nth-child(2) strong{color:var(--green)}
.traffic em{font-size:10px;font-weight:400;font-style:normal}
.alert{width:100%;flex-wrap:wrap;gap:6px 12px;padding:12px 17px;overflow-wrap:anywhere}
.alert strong{font-weight:600}.alert .sub{flex:1 1 270px}.alert .arrow{margin-left:auto}
.band{padding:0;overflow:hidden}.band .title{padding:16px 18px 11px;width:100%}
.band h2{display:flex;gap:9px;align-items:center}
.band:last-child ha-icon{color:var(--green)}
.row{display:grid;grid-template-columns:minmax(0,1fr) 100px 100px 105px 74px;align-items:center;gap:10px;padding:11px 14px;min-height:45px;border-top:1px solid var(--edge)}
.row .name{overflow-wrap:anywhere}.row .db{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:550}
.legend{color:var(--muted);font-size:12px;min-height:0;background:color-mix(in srgb,currentColor 5%,transparent);padding-block:7px}
.legend span:last-child{text-align:right}
.row.relay{width:100%;background:color-mix(in srgb,var(--blue) 6%,transparent);border-left:3px solid var(--blue)}
.row.relay:hover{background:color-mix(in srgb,var(--blue) 13%,transparent)}
.group-title{color:var(--blue);display:flex;align-items:center;justify-content:space-between;gap:6px;padding:11px 16px;border-top:1px solid var(--edge);font-size:14px;font-weight:600}
.via-s3 .group-title{color:var(--blue);background:color-mix(in srgb,var(--blue) 9%,transparent)}
.group-title small{font-weight:400;font-variant-numeric:tabular-nums}
.band .title small{text-align:right}
.quality{font-size:12px;gap:7px;color:var(--q);font-weight:600}
.bars{display:flex;align-items:end;gap:2px;flex:none;height:16px}
.bars i{width:4px;background:currentColor;border-radius:1px}
.bars i.off{background:color-mix(in srgb,var(--muted) 24%,transparent)}
.empty{padding:18px;color:var(--muted)}.graph{min-width:0}.graph>*{display:block}
@container(max-width:1100px){.summary{grid-template-columns:repeat(2,minmax(0,1fr))}.graph{grid-column:1/-1}}
@container(max-width:840px){.bands{grid-template-columns:minmax(0,1fr)}main{padding:12px}.metrics,.summary,.bands,main{gap:10px}}
@container(max-width:640px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.summary{grid-template-columns:minmax(0,1fr)}.metric{padding:12px}.value b{font-size:21px}.line{min-height:40px}.row{font-size:13px}.legend{font-size:11px}.alert .arrow{display:none}.band .title{padding-inline:12px}}
@container(max-width:460px){.value{flex-wrap:wrap}.value small{font-size:11px}.metric .sub{font-size:12px}main{padding:8px}h1{font-size:20px}}

.identity,.nathead{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.version{font-size:13px;font-weight:600;color:var(--blue);background:color-mix(in srgb,var(--blue) 10%,transparent);padding:5px 10px;border-radius:20px}
.detail{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:14px}
.detail h2{display:flex;align-items:center;gap:8px}
.info .line b{overflow-wrap:anywhere}
.nathead{justify-content:space-between;margin-bottom:12px}
.natgrid{display:grid;grid-template-columns:1.2fr 1fr 1.65fr .8fr .9fr;gap:8px;align-items:center;font-size:13px;border-top:1px solid var(--edge);padding:12px 0;font-variant-numeric:tabular-nums}
.natgrid>*{min-width:0;overflow-wrap:anywhere}
.natgrid>:nth-child(4),.natgrid>:last-child{text-align:right}
.natgrid b{font-weight:600}
.natgrid .proto{color:var(--blue);font-weight:600}
.natgrid .loaded{color:var(--green)}
.natgrid .check{color:var(--amber)}
.natgrid.labels{font-size:12px;color:var(--muted);padding:8px 0}
.natfooter{font-size:12px;color:var(--muted);margin-top:5px}
@container(max-width:1050px){.detail{grid-template-columns:1fr;gap:10px}}
@container(max-width:665px){
.natgrid.labels{display:none}
.natgrid{grid-template-columns:1fr auto;gap:6px}
.natgrid b{font-size:14px}.natgrid>:last-child{grid-row:1;grid-column:2}
.natgrid>:nth-child(3){grid-column:1/-1;grid-row:3}
.natgrid>:nth-child(3):before{content:'→ ';color:var(--muted)}
.natgrid>:nth-child(4):after{content:' paq.'}
.identity{gap:7px}.version{font-size:12px}
}
.band{container:radio / inline-size;min-width:0}
.row .name small{display:block;font-size:11px;font-variant-numeric:tabular-nums;margin-top:2px}
.rate{display:flex;justify-content:center;align-items:center;gap:4px;white-space:nowrap;font-size:12px;font-variant-numeric:tabular-nums}
.rate b{font-size:15px;line-height:1}.rx b{color:var(--blue)}.tx b{color:var(--green)}
.legend .rate{font-weight:500}
@container radio (max-width:600px){
 .row{grid-template-columns:minmax(0,1fr) 99px 98px 70px;gap:3px 9px;padding:9px 12px}
 .row .name,.row .quality,.row .db,.legend .device,.legend .grade,.legend .signal{grid-row:1/3}
 .row .rx,.row .tx{grid-column:2}.row .rx{grid-row:1}.row .tx{grid-row:2}
 .row .quality,.legend .grade{grid-column:3}.row .db,.legend .signal{grid-column:4}
 .row .tx,.row .rx{justify-content:flex-start}
 .legend{padding-block:5px}
}
@container radio (max-width:455px){
 .row{grid-template-columns:minmax(0,1fr) 89px 53px 61px;gap:3px 5px;padding-inline:7px;font-size:12px}
 .row .quality{flex-direction:column;gap:2px;font-size:10px}
 .rate,.legend,.row .name small{font-size:10.5px}
 .rate{gap:2px}
}
@container radio (max-width:335px){
 .row{grid-template-columns:minmax(0,1fr) 53px 61px}
 .row .rx,.row .tx{grid-row:3;grid-column:1/4;justify-self:start}
 .row .tx{justify-self:end}
 .row .quality,.legend .grade{grid-column:2}.row .db,.legend .signal{grid-column:3}
}
`
const sensor=k=>'sensor.ax3600_'+k
const binary=k=>'binary_sensor.ax3600_'+k
const present=s=>s!=null&&!['unknown','unavailable',''].includes(s)
const fmt=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:2})
const metricDefs=[['rx','Réception','arrow-down-bold'],['tx','Envoi','arrow-up-bold'],['latency','Latence','pulse'],['stations','Appareils Wi-Fi','wifi']]
const groups=[
 ['État du réseau',[['wan','Fibre WAN'],['internet','Internet'],['dns','DNS'],['lan1','Ethernet LAN 1'],['lan2','Ethernet LAN 2'],['lan3','Ethernet LAN 3']]],
 ['Routeur',[['cpu','Processeur'],['ram','Mémoire utilisée'],['temp','Température max.'],['uptime','En service depuis'],['sessions','Connexions suivies'],['leases','Baux DHCP']]]
]
function el(parent,tag,cls='',text){
 const node=document.createElement(tag)
 if(cls)node.className=cls
 if(text!=null)node.textContent=text
 parent.append(node)
 return node
}
function icon(parent,name){el(parent,'ha-icon').setAttribute('icon','mdi:'+name)}
function button(parent,cls,id){const b=el(parent,'button',cls);b.dataset.entity=id;return b}
function relayStations(states,direct){
 const rows=[]
 let available=0
 for(const [id,s] of Object.entries(states)){
  const m=id.match(/^binary_sensor\.esp_now_gateway_s3_wifi_(\d+)_/)
  if(!m||!['off','on'].includes(s.state))continue
  available++
  if(s.state!=='on')continue
  const via='sensor.esp_now_gateway_s3_wifi_'+m[1]+'_signal_recu'
  const signal=Number(states[via]?.state)
  const name=(s.attributes?.friendly_name||'').replace(/^.*?wi-?fi\s*\d+\s*[-–·:]?\s*/i,'').trim()||'Appareil '+m[1]
  if(!direct.some(r=>r.name===name))rows.push({name,via,db:signal<0&&signal>-127?Math.round(signal):null})
 }
 rows.sort((a,b)=>(a.db??1)-(b.db??1)||a.name.localeCompare(b.name,'fr'))
 return {rows,available}
}
// Rates come from the same unrecorded snapshot as the station inventory.
// Never guess between two clients advertising the same hostname.
function attachRates(rows, band, raw){
 const byId=new Map()
 for(const line of String(raw||'').split('\n')){
  const [link,ip,name,rx,tx]=line.trim().split(/\s+/)
  if(link!=='wifi'+band||!tx)continue
  const rate={ip:ip==='-'?'':ip,rx,tx}
  for(const key of new Set([ip,name.toLowerCase()])){
   if(key!=='-')byId.set(key,byId.has(key)?null:rate)
  }
 }
 const seen=new Set(),duplicates=new Set()
 for(const {id} of rows){
  if(seen.has(id))duplicates.add(id)
  seen.add(id)
 }
 for(const row of rows)if(!duplicates.has(row.id))row.rate=byId.get(row.id)
}
function rateText(bits){
 if(!/^\d+$/.test(bits)||!Number.isSafeInteger(+bits))return '—'
 const value=Number(bits)
 const unit=value>=999500000?3:value>=999500?2:value>=1000?1:0
 const n=value/1000**unit
 return n.toLocaleString('fr-FR',{maximumFractionDigits:n>=100?0:n>=10?1:2})+' '+['bit/s','kbit/s','Mbit/s','Gbit/s'][unit]
}
function rateCells(row,rate,relay){
 for(const [key,title,arrow] of [['rx','Réception','↓'],['tx','Émission','↑']]){
  const cell=el(row,'span','rate '+key)
  const value=rateText(rate?.[key])
  el(cell,'b','',arrow).setAttribute('aria-hidden','true')
  el(cell,'span','',value)
  cell.title=relay?'Le relais S3 ne fournit pas de débit individuel':title+' de l’appareil · '+(value==='—'?'mesure indisponible':value)
  cell.setAttribute('aria-label',cell.title)
 }
}
function bandRows(host,rows,empty){
 host.replaceChildren()
 if(!rows.length){el(host,'p','empty',empty);return}
 for(const {name,db,via,rate} of rows){
  const row=via?button(host,'row relay',via):el(host,'div','row')
  const score=db===null?0:db>=-50?5:db>=-60?4:db>=-67?3:db>=-75?2:1
  const text=['Inconnu','Faible','Moyen','Bon','Très bon','Excellent'][score]
  const device=el(row,'span','name',name)
  if(rate?.ip&&rate.ip!==name)el(device,'small','',rate.ip)
  rateCells(row,rate,via)
  const q=el(row,'div','quality')
  q.style.setProperty('--q','var(--'+['muted','red','amber','blue','green','green'][score]+')')
  const bars=el(q,'span','bars');bars.setAttribute('aria-hidden','true')
  for(let i=1;i<=5;i++)el(bars,'i',i>score?'off':'').style.height=(1+i*3)+'px'
  el(q,'span','',text)
  el(row,'span','db',db==null?'—':'−'+Math.abs(db)+' dBm')
 }
}
class Ax3600Reseau extends HTMLElement{
 constructor(){
  super()
  this.attachShadow({mode:'open'})
  this.shadowRoot.addEventListener('click',e=>{
   const entityId=e.target.closest('button')?.dataset.entity
   if(entityId)this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:this.links?.[entityId]||entityId},bubbles:true,composed:true}))
  })
 }
 setConfig(config){
  const r=this.shadowRoot
  r.replaceChildren();el(r,'style','',style)
  const bar=el(r,'div');bar.style.cssText='display:flex;align-items:center;padding:6px 12px;gap:12px;background:var(--app-header-background-color);color:var(--app-header-text-color)'
  const menu=el(bar,'button');menu.setAttribute('aria-label','Menu');icon(menu,'menu');menu.onclick=()=>this.dispatchEvent(new CustomEvent('hass-toggle-menu',{bubbles:true,composed:true}));el(bar,'strong','','Réseau')
  const main=el(r,'main'),head=el(main,'header')
  const identity=el(head,'div','identity')
  el(identity,'h1','','Xiaomi AX3600')
  this.version=button(identity,'version',sensor('systeme_nat'))
  this.diagKey=null
  this.status=el(head,'div','status')
  this.nodes=[]
  this.traffic=[]
  const metrics=el(main,'div','metrics')
  for(const [k,name,ic] of metricDefs){
   const b=button(metrics,'box metric',sensor(k)),t=el(b,'div','sub')
   icon(t,ic);t.append(' '+name)
   const v=el(b,'div','value')
   this.nodes.push({k,id:sensor(k),n:el(v,'b'),unit:el(v,'small')})
  }
  const alert=button(main,'box alert',sensor('dernier_nouvel_appareil'))
  icon(alert,'access-point-plus');el(alert,'strong','','Nouveaux appareils')
  this.alert=el(alert,'span','sub');el(alert,'span','arrow','›')
  this.inventory=el(main,'ha-routeur-table')
  const summary=el(main,'div','summary')
  groups.forEach(([title,items],i)=>{
   const box=el(summary,'div','box');el(box,'h2','title',title)
   for(const [k,name] of items){
    const id=i?sensor(k):binary(k),b=button(box,'line',id)
    el(b,'span','',name)
    const n=el(b,'b'),port=/^(wan|lan[123])$/.test(k)
    if(port)b.classList.add('port')
    this.nodes.push({k,id,n,binary:!i,port,devices:port&&k!=='wan'?el(b,'small'):null})
    if(port&&k!=='wan'){
     const strip=el(box,'div','traffic')
     const stats=[['down','↓ Réception'],['up','↑ Envoi'],['ping','Latence']].map(([key,title])=>{
      const id=sensor(k+'_'+key),btn=button(strip,'',id)
      btn.title=key==='ping'?'Temps aller-retour depuis le routeur':'Débit moyen depuis le dernier relevé, côté appareil'
      return {id,key,caption:el(btn,'small','',title),value:el(btn,'strong')}
     })
     this.traffic.push({k,strip,stats})
    }
   }
  })
  const container=el(summary,'div','graph')
  this.graph=null
  window.loadCardHelpers().then(helpers=>{
   if(container!==this.shadowRoot.querySelector('.graph'))return
   this.graph=helpers.createCardElement(config.graph)
   container.append(this.graph)
   if(this.current)this.graph.hass=this.current
  }).catch(()=>el(container,'div','box','Graphique indisponible'))
  this.detail=el(main,'div','detail')
  const bands=el(main,'div','bands')
  this.bands=['24','5'].map(k=>{
   const box=el(bands,'section','box band')
   const t=button(box,'title',sensor('wifi'+k)),h=el(t,'h2')
   icon(h,'wifi');h.append(k==='24'?'2,4 GHz':'5 GHz')
   const count=el(t,'small'),legend=el(box,'div','row legend')
   el(legend,'span','device','Appareil')
   for(const [key,title,arrow] of [['rx','Réception','↓'],['tx','Émission','↑']]){
    const cell=el(legend,'span','rate '+key)
    el(cell,'b','',arrow)
    cell.append(title)
    cell.title='Débit Wi-Fi moyen de l’appareil, réseau local inclus'
   }
   el(legend,'span','grade','Qualité')
   el(legend,'span','signal','Signal ↑')
   const group=(parent,name)=>{
    const heading=el(parent,'div','group-title')
    el(heading,'span','',name)
    return el(heading,'small')
   }
   const band={k,count,raw:Symbol()}
   if(k==='24'){
    const section=el(box,'div','via-s3')
    band.relayCount=group(section,'Via le relais S3')
    band.relayHost=el(section,'div')
    band.directCount=group(box,'En direct sur l’AX3600')
   }
   band.host=el(box,'div')
   return band
  })
  if(this.current)this.hass=this.current
 }
 getCardSize(){return 31}
 diagnostics(h){
  const sys=h.states[sensor('systeme_nat')],sessions=h.states[sensor('sessions')]?.state
  const key=[sys?.last_updated,sys?.state,sessions].join('|')
  if(key===this.diagKey)return
  this.diagKey=key
  const ok=present(sys?.state),a=ok?sys.attributes:{}
  this.version.textContent=ok?'OpenWrt '+sys.state:'OpenWrt · indisponible'
  this.detail.replaceChildren()
  const info=el(this.detail,'section','box info'),title=el(info,'h2','title')
  icon(title,'chip');title.append('Système')
  const field=(k,v)=>{
   const key={'Révision':'revision','Noyau Linux':'noyau','Espace libre':'libre_ko','Connexions':'utilisation','Charge · 1 / 5 / 15 min':'charge_1','Canaux Wi-Fi':'canal_24'}[k]
   const row=button(info,'line',sensor(key));el(row,'span','',k);el(row,'b','',v||'—')}
  field('Révision',a.revision)
  field('Noyau Linux',a.noyau)
  field('Espace libre',a.total_ko?Math.round(a.libre_ko/1024)+' / '+Math.round(a.total_ko/1024)+' Mio':'—')
  field('Connexions',a.capacite&&present(sessions)?fmt(sessions)+' / '+fmt(a.capacite)+' · '+fmt(100*sessions/a.capacite)+' %':'—')
  field('Charge · 1 / 5 / 15 min',a.charge?.split(' ').map(fmt).join(' / '))
  const channels=a.canaux?.trim().split(/\s+/)
  field('Canaux Wi-Fi',channels?.length===4?channels[0]+' ('+channels[1]+' MHz) · '+channels[2]+' ('+channels[3]+' MHz)':'—')
  const box=el(this.detail,'section','box nat'),top=el(box,'div','nathead'),heading=el(top,'h2')
  const details=button(top,'sub',sensor('nat'));details.textContent='Voir le capteur'
  icon(heading,'swap-horizontal');heading.append('Redirections NAT')
  const nat=a.nat
  if(!Array.isArray(nat)){el(box,'p','sub','Données du routeur indisponibles');return}
  const loaded=x=>x.active===1&&Number.isFinite(x.paquets)
  el(top,'small','',nat.filter(loaded).length+' / '+nat.length+' chargées')
  if(!nat.length){el(box,'p','sub','Aucune redirection WAN configurée');return}
  const head=el(box,'div','natgrid labels')
  for(const name of ['Service','Port WAN','Destination locale','Paquets','État'])el(head,'span','',name)
  for(const x of nat){
   const row=el(box,'div','natgrid')
   const service=x.nom
   el(row,'b','',service).title=x.nom
   el(row,'span','proto',x.protocole.toUpperCase()+' '+(x.externe||'Tous'))
   el(row,'span','', (x.cible||'Routeur')+(x.interne?':'+x.interne:''))
   el(row,'span','',loaded(x)?fmt(x.paquets):'—')
   el(row,'b',!x.active?'quiet':loaded(x)?'loaded':'check',!x.active?'Désactivée':loaded(x)?'Chargée':'À vérifier')
  }
  el(box,'p','natfooter','Les compteurs du pare-feu repartent à zéro au rechargement des règles. L’accès depuis Internet n’est pas testé.')
 }
 set hass(h){
  const source=Object.values(h.states).find(x=>x.attributes.routeur_role==='inventory')
  const snap=source?.attributes.snapshot||{}
  const metrics=Object.values(h.states).filter(x=>x.attributes.routeur_metric)
  const ids=['rx','tx'].map(k=>metrics.find(x=>x.attributes.routeur_metric===k)?.entity_id||sensor(k))
  if(!this.nodes||ids.join()!==this.ids){
   this.ids=ids.join();this.current=null
   this.setConfig({graph:{type:'history-graph',title:'Trafic réseau · 6 h',hours_to_show:6,entities:ids}})
  }
  this.current=h
  const states={...h.states}
  this.links={}
  if(source){
   for(const [k,v] of Object.entries(snap)){
    const flag=['internet','wan','dns','lan1','lan2','lan3'].includes(k)
    const id=flag?binary(k):sensor(k==='systeme'?'systeme_nat':k)
    if(states[id] && present(states[id].state))continue
    const attrs=k==='systeme'?{...v}:k==='stations'?{...snap.wifi}:{}
    if(k.endsWith('_speed'))attrs.appareils=(snap[k.split('_')[0]+'_clients']||'').split('\n').filter(Boolean)
    if(k.endsWith('_ping'))attrs.cible=snap[k.split('_')[0]+'_target']
    attrs.unit_of_measurement=({cpu:'%',ram:'%',temp:'°C',rx:'Mbit/s',tx:'Mbit/s',uptime:'h',latency:'ms'})[k]||''
    states[id]={state:v==null?'unknown':flag?v?'on':'off':String(k==='systeme'?v.version:v),attributes:attrs,last_updated:source.last_updated}
    this.links[id]=source.entity_id
   }
  }
  for(const metric of metrics){
   const key=metric.attributes.routeur_metric
   const id=key==='version'?sensor('systeme_nat'):metric.entity_id.startsWith('binary_sensor.')?binary(key):sensor(key)
   this.links[id]=metric.entity_id
   if(key!=='version' && present(metric.state))states[id]=metric
  }
  const original=h
  if(!Object.keys(h.states).some(k=>k.startsWith('binary_sensor.esp_now_gateway_s3_wifi_'))){
   this.shadowRoot.querySelector('.via-s3')?.setAttribute('hidden','')
  }
  h={...h,states}
  this.toggleAttribute('dark',h.themes?.darkMode??matchMedia('(prefers-color-scheme: dark)').matches)
  this.inventory.hass=original
  this.diagnostics(h)
  if(this.graph)this.graph.hass=original
  const state=id=>h.states[id]?.state
  const link=['wan','internet','dns'].map(k=>state(binary(k)))
  const ok=link.every(v=>v==='on'),bad=link.includes('off')
  this.status.className='status'+(ok?'':bad?' bad':' quiet')
  this.status.replaceChildren();el(this.status,'i','dot')
  this.status.append(ok?'Réseau opérationnel':bad?'Réseau à vérifier':'État indisponible')
  for(const {id,k,n,unit,binary:flag,port,devices} of this.nodes){
   const v=state(id),u=h.states[id]?.attributes?.unit_of_measurement||''
   n.className=''
   let val='—'
   if(flag&&present(v)){
    const on=v==='on'
    val=on?(k==='dns'?'Actif':'Connecté'):(k==='dns'?'Inactif':'Déconnecté')
    n.className=on?'status':['wan','dns','internet'].includes(k)?'bad':'quiet'
   }else if(present(v)&&Number.isFinite(+v)){
    val=fmt(v)
    if(k==='uptime'&&u==='h')val=Math.floor(v/24)+' j '+Math.floor(v%24)+' h'
    else if(!unit&&u)val+=' '+u
   }
   if(port){
    const speed=h.states[sensor(k+'_speed')]
    const rate=Number(speed?.state)
    const connected=v==='on'
    if(connected&&rate>0){
     val=rate>=1000?fmt(rate/1000)+' Gbit/s':fmt(rate)+' Mbit/s'
     if(rate<1000)n.classList.add('slow')
    }
    const names=speed?.attributes?.appareils
    if(devices)devices.textContent=connected&&Array.isArray(names)&&names.length?
      names.map(x=>labels[x.toLowerCase()]||x.replaceAll('-',' ')).join(' · '):''
    n.parentElement.title=connected?'Lien actif · Vitesse négociée':val
   }
   n.textContent=val
   if(unit)unit.textContent=present(v)?u:''
  }
  for(const {k,strip,stats} of this.traffic){
   strip.hidden=state(binary(k))!=='on'
   if(strip.hidden)continue
   for(const {id,key,caption,value} of stats){
    const s=h.states[id],ping=key==='ping',target=s?.attributes?.cible
    if(ping)caption.textContent=target?'Ping '+target:'Latence'
    if(!present(s?.state)||!Number.isFinite(+s.state)){
     value.textContent='—'
     continue
    }
    const low=!ping&&+s.state<1
    const number=low?Math.round(+s.state*1000):+s.state
    value.textContent=fmt(number)+' '
    el(value,'em','',ping?'ms':low?'kbit/s':'Mbit/s')
   }
  }
  const last=h.states[sensor('dernier_nouvel_appareil')],a=last?.attributes||{}
  const signal=h.states[sensor('stations')]
  const active=state('automation.ax3600_nouvel_appareil_sur_le_reseau')==='on'&&present(signal?.state)&&present(last?.state)
  // Keep the original event details, but resolve the display name by MAC even offline.
  const normalizeMac=value=>String(value||'').replace(/[:-]/g,'').toLowerCase()
  const eventMac=normalizeMac(a.mac)
  const sameDevice=d=>d?.connections?.some(([kind,value])=>kind==='mac'&&normalizeMac(value)===eventMac)
  let eventName=last?.state,handled=false
  if(/^[0-9a-f]{12}$/.test(eventMac)){
   const current=this.inventory.rows?.find(row=>sameDevice(original.devices?.[original.entities?.[row.id]?.device_id]))
   const device=Object.values(original.devices||{}).find(d=>sameDevice(d)&&d.name_by_user?.trim()&&!d.disabled_by)
   // A DHCP hostname or a reused IP alone must never dismiss an alert.
   handled=!!device&&Object.values(original.entities||{}).some(e=>e.device_id===device.id&&!e.disabled_by)
   eventName=device?.name_by_user||current?.name||eventName
  }
  this.alert.textContent=(active?'':'Surveillance indisponible. ')+(a.mac?[eventName,a.liaison,a.ip,a.mac,a.date].filter(Boolean).join(' · '):active?'Surveillance active · Aucun nouvel appareil détecté':'')
  if(source?.attributes.alerts)this.alert.textContent=source.attributes.last_client||'Surveillance active'
  if(source&&!source.attributes.alerts&&!last)this.alert.textContent='Alertes désactivées'
  const banner=this.shadowRoot.querySelector('.alert')
  banner.disabled=!last
  banner.hidden=active&&handled&&!source?.attributes.alerts
  for(const b of this.bands){
   const v=state(sensor('wifi'+b.k))?.replace(/\.0+$/,'')
   const raw=present(signal?.state)?signal.attributes['b'+b.k]:null
   const rates=present(source?.state)?snap.wifi?.rates:null
   if(raw!==b.raw||rates!==b.rates){
    b.raw=raw;b.rates=rates;b.direct=stations(raw)
    attachRates(b.direct,b.k,rates)
    bandRows(b.host,b.direct,raw==null?'Mesures indisponibles':'Aucun appareil connecté')
   }
   const plural=n=>n+' appareil'+(+n>1?'s':'')
   b.count.textContent=present(v)?plural(v):'—'
   if(b.relayHost){
    const {rows,available}=relayStations(h.states,b.direct)
    const key=JSON.stringify([available,rows])
    if(b.relayKey!==key){
     b.relayKey=key
     bandRows(b.relayHost,rows,available?'Aucun appareil connecté':'Relais indisponible')
    }
    b.directCount.textContent=present(v)?plural(v):'—'
    b.relayCount.textContent=available?plural(rows.length):'—'
    b.count.textContent=present(v)?v+' en direct'+(available?' + '+rows.length+' via relais':''):'—'
   }
  }
 }
}
if(!customElements.get('ha-routeur-panel'))customElements.define('ha-routeur-panel',Ax3600Reseau)
