/* Carte locale pour Home Assistant. Aucun appel réseau externe. */
class RouterClients extends HTMLElement {
  constructor() {
    super();
    const root=this.attachShadow({mode:'open'});
    root.innerHTML=`<style>
    :host{display:block;color:var(--primary-text-color,inherit);min-width:0}
    section{background:var(--ha-card-background,var(--card-background-color,#142338));border:1px solid var(--divider-color,#849ab536);border-radius:18px;padding:16px}
    header,.tools,.client{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    header{justify-content:space-between;margin-bottom:12px}
    h2{font-size:18px;margin:0}small{color:var(--secondary-text-color,#9bb5cc)}
    input,select{font:inherit;font-size:14px;color:inherit;background:transparent;border:1px solid #879db978;border-radius:12px;min-height:40px;padding:0 10px;box-sizing:border-box}
    option{background:var(--card-background-color,#142338);color:var(--primary-text-color,inherit)}
    input{flex:1;min-width:130px}
    .list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,285px),1fr));gap:7px;max-height:380px;overflow:auto;margin-top:12px}
    .client{background:#859abb13;border-radius:12px;padding:8px 10px;min-width:0;gap:6px}
    button,a{font:inherit;color:inherit;cursor:pointer;background:none;border:0;text-align:left;min-height:42px}
    button{min-width:0;flex:1;padding:0}b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}
    .ip{font-size:13px;font-variant-numeric:tabular-nums;color:var(--primary-color,#53c6ed)}
    a{display:grid;place-items:center;min-width:34px;text-decoration:none}
    button:hover,a:hover{text-decoration:underline}
    </style><section><header><h2>Appareils du réseau</h2><small role="status"></small></header>
    <div class="tools"><input type="search" aria-label="Nom ou adresse IP" placeholder="Nom ou adresse IP">
    <select aria-label="Connexion"><option value="">Tous les accès</option></select></div>
    <div class="list"></div></section>`;
    this.channels={lan1:'LAN 1',lan2:'LAN 2',lan3:'LAN 3',wifi24:'Wi-Fi 2,4 GHz',wifi5:'Wi-Fi 5 GHz'};
    for(const [k,v] of Object.entries(this.channels))root.querySelector('select').add(new Option(v,k));
    root.querySelector('.tools').oninput=()=>this.draw();
  }
  setConfig(config) {this.config=config}
  set hass(h) {
    this.h=h;
    const ids=Object.keys(h.entities||{}).filter(k=>h.entities[k].platform==='ha_routeur');
    const data=ids.map(k=>h.states[k]).filter(s=>s && s.state!=='unavailable');
    const devices=h.devices||{};
    if(this.devices===devices && this.data?.length===data.length && data.every((s,i)=>s===this.data[i]))return;
    this.devices=devices;this.data=data;
    this.rows=data.filter(s=>s.attributes.routeur_role==='client').map(s=>{
      const dev=devices[h.entities[s.entity_id].device_id];
      const mac=dev?.connections?.find(c=>c[0]==='mac')?.[1];
      const others=mac?Object.values(devices).filter(d=>d.id!==dev.id&&d.connections?.some(c=>c[0]==='mac'&&c[1]===mac)):[];
      const match=devices[s.attributes.linked_device]||(others.length===1?others[0]:null);
      return {id:s.entity_id,name:match?.name_by_user||s.attributes.client,
        ip:s.state==='unknown'?'IP inconnue':s.state, link:s.attributes.liaison,
        device:match?.id||dev?.id,matched:!!match};
    }).sort((a,b)=>a.name.localeCompare(b.name,'fr',{numeric:true}));
    this.draw();
  }
  draw(){
    const r=this.shadowRoot,list=r.querySelector('.list'),q=r.querySelector('input').value.trim().toLowerCase(),link=r.querySelector('select').value;
    const results=(this.rows||[]).filter(x=>(!link||x.link===link)&&(x.name+' '+x.ip).toLowerCase().includes(q));
    r.querySelector('small').textContent=this.data?.some(s=>s.attributes.routeur_role==='inventory')?
      results.length+' / '+this.rows.length+' détectés':'En attente du routeur';
    list.replaceChildren();
    for(const x of results){
      const row=document.createElement('div');row.className='client';
      const b=document.createElement('button'),name=document.createElement('b'),ip=document.createElement('span'),medium=document.createElement('small');
      name.textContent=x.name;name.title=x.name;ip.className='ip';ip.textContent=x.ip;
      medium.textContent=this.channels[x.link]||x.link;
      b.append(name,ip);b.onclick=()=>this.dispatchEvent(new CustomEvent('hass-more-info',{detail:{entityId:x.id},bubbles:true,composed:true}));
      row.append(b,medium);
      if(this.h.user?.is_admin && x.device){
        const a=document.createElement('a');a.href='/config/devices/device/'+encodeURIComponent(x.device);
        a.title=x.matched?'Ouvrir la fiche existante':'Ouvrir la fiche réseau';
        a.setAttribute('aria-label',a.title+' · '+x.name);a.textContent='↗';row.append(a);
      }
      list.append(row);
    }
    if(!results.length && this.rows?.length)list.textContent='Aucun appareil correspondant';
  }
}
if(!customElements.get('ha-routeur-clients'))customElements.define('ha-routeur-clients',RouterClients);
