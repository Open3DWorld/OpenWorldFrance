const $=s=>document.querySelector(s), DEPOT='Open3DWorld/openworldfrance', MAIL='contact@openworldfrance.fr';
const BASE='https://tabular-api.data.gouv.fr/api/resources/3a52af4a-f9da-4dcc-8110-b07774dfb3bc/data/';
const q=$('#commune'), sugg=$('#sugg'), zone=$('#missions'), liste=$('#liste'), filtre=$('#filtre'), plus=$('#plus');
const el=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e;};
const json=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(r.status);return r.json();};
const sansAccent=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
let missions=[], montre=12, commune=null, prises=new Map(), jeton=0;

let t; q.addEventListener('input',()=>{clearTimeout(t);t=setTimeout(async()=>{
  const v=q.value.trim(); if(v.length<2){sugg.hidden=true;return;}
  const r=await json(`https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(v)}&boost=population&limit=6&fields=nom,code,codeDepartement`).catch(()=>[]);
  if(q.value.trim()!==v)return;
  sugg.replaceChildren(...r.map(c=>el('button',{type:'button',textContent:`${c.nom} (${c.codeDepartement})`,onclick:()=>choisir(c)}))); sugg.hidden=!r.length;
},250);});

function codes(c){ // Paris, Lyon, Marseille : la base classe par arrondissement
  const a={'75056':[75101,20],'69123':[69381,9],'13055':[13201,16]}[c];
  return a?Array.from({length:a[1]},(_,i)=>String(a[0]+i)):[c];
}
async function monuments(code){
  const liste=codes(code), crit=liste.length>1?`COG_Insee_lors_de_la_protection__in=${liste.join(',')}`:`COG_Insee_lors_de_la_protection__exact=${code}`;
  let u=`${BASE}?${crit}&page_size=50&columns=Reference,Titre_editorial_de_la_notice,Denomination_de_l_edifice,Adresse_forme_editoriale,coordonnees_au_format_WGS84`, out=[];
  for(let i=0;u&&i<40;i++){const r=await json(u);out.push(...r.data);u=r.links.next;}
  return out;
}
const CONNUS=['cathédrale','arc de triomphe','amphithéâtre','arènes','château','aqueduc','basilique','abbaye','beffroi','hôtel de ville','théâtre','pont','phare','tour','église','fontaine','halle','gare'];
const rang=d=>{const i=CONNUS.findIndex(x=>(d||'').toLowerCase().split(/\s*;\s*/).includes(x));return i<0?CONNUS.length:i;};
async function reservations(){
  try{const r=await json(`https://api.github.com/repos/${DEPOT}/issues?state=open&per_page=100`);
    return new Map(r.map(i=>[(i.title.match(/\[mission ([A-Z0-9-]+)\]/)||[])[1],i.html_url]).filter(x=>x[0]));}
  catch{return null;}
}
async function choisir(c,ouvre){
  const moi=++jeton; commune=c; q.value=c.nom; sugg.hidden=true; zone.hidden=false; filtre.value=''; montre=12;
  $('#titre').textContent=`Ce qu’il manque à ${c.nom}`; liste.replaceChildren(el('li',{},el('button',{type:'button',textContent:'Recherche…'}))); plus.hidden=true;
  history.replaceState(null,'',`?commune=${c.code}`);
  const [mh,p,pj]=await Promise.all([monuments(c.code).catch(()=>null),reservations(),json('data/projects.json').catch(()=>[])]);
  const faits=[...pj,{codeInsee:'34172',auteur:'Enzo Valvasori',connectee:true}].filter(x=>x.codeInsee===c.code), carte=faits.some(x=>x.connectee)?'Connectée':faits.length?'Commencée':'';
  if(moi!==jeton)return;
  prises=p||new Map();
  $('#avis').textContent=[mh?'':'La liste des monuments ne répond pas : réessayez dans un instant.',p?'':'Les réservations ne sont pas vérifiables pour le moment.'].join(' ').trim();
  missions=[{id:`CARTE-${c.code}`,nom:`La carte de ${c.nom}`,detail:faits.length?`Par ${[...new Set(faits.map(x=>x.auteur))].join(', ')}`:'Terrain et bâtiments de départ fournis par une commande',carte:true,etat:carte},
    ...(mh||[]).map(m=>({id:m.Reference,nom:m.Titre_editorial_de_la_notice||m.Denomination_de_l_edifice||m.Reference,detail:m.Adresse_forme_editoriale||'Monument historique',rang:rang(m.Denomination_de_l_edifice),gps:m.coordonnees_au_format_WGS84}))
      .sort((a,b)=>a.rang-b.rang||a.nom.localeCompare(b.nom,'fr'))];
  filtre.hidden=missions.length<13; dessine(ouvre);
}
function prompt(m){
  const commun=`Montre-moi le rendu et attends mon accord avant de publier quoi que ce soit. N'invente rien : si une dimension ou un détail manque, demande-moi une photo ou une mesure. N'utilise aucun maillage ni image tirés de Google Maps ou Street View. Liste chaque source avec sa licence.`;
  if(m.carte)return `Aide-moi à construire la carte 3D de ${commune.nom} (code INSEE ${commune.code}) pour OpenWorldFrance.

Clone https://github.com/Open3DWorld/openworld-standard, lis docs/STANDARD.fr.md et https://doc.openworldfrance.fr/commencer/creer/, puis lance :
npm install
node tools/start.mjs ${commune.code} ../ma-carte
Améliore la maquette obtenue, lieu par lieu, en commençant par ce que je connais (demande-le-moi).
Complète openworld.json sans rien inventer, puis vérifie avec : node tools/validate.mjs ../ma-carte
Quand c'est prêt, prépare la demande : https://github.com/${DEPOT}/issues/new?template=connecter.yml

${commun}`;
  return `Aide-moi à modéliser en 3D « ${m.nom} » à ${commune.nom} pour OpenWorldFrance.

Notice officielle : https://pop.culture.gouv.fr/notice/merimee/${m.id}${m.gps?`\nPosition (latitude, longitude) : ${m.gps}`:''}
Lis https://doc.openworldfrance.fr/standard/repere/ et https://github.com/${DEPOT}/blob/main/CONTRIBUTING.md.

Livrable : ${m.id}.glb (glTF binaire, 1 unité = 1 m, Y vers le haut, X vers l'est, origine au centre de la base, 50 000 triangles et 2 Mo au plus, textures intégrées, sans Draco) et ${m.id}.json (nom, référence, latitude, longitude, auteur, sources, licence).
Publie les deux dans un dépôt public à mon nom, puis donne-moi le lien à envoyer.

${commun}`;
}
function voies(m){
  const d=el('div',{className:'ct-voies'}), lien=(txt,href,cls='')=>el('a',{textContent:txt,href,className:cls,target:href.startsWith('mailto')?'':'_blank',rel:'noopener'});
  const sujet=`[mission ${m.id}] ${m.nom} (${commune.nom})`;
  const corps=`Commune : ${commune.nom} (${commune.code})\nSujet : ${m.nom}\nRéférence : ${m.id}\n\nJe joins mes photos (la façade, les côtés, les détails).\nCe que je sais du lieu : \nNom à afficher : \n\nJe confirme avoir le droit de proposer ces contenus et j'accepte la clause de contribution : https://github.com/${DEPOT}/blob/main/CONTRIBUTING.md`;
  const zoneTexte=el('textarea',{readOnly:true,hidden:true,value:prompt(m)}); zoneTexte.setAttribute('aria-label','Texte à coller dans votre IA');
  const copier=el('button',{type:'button',className:'go',textContent:'Construire avec mon IA',onclick:async()=>{zoneTexte.hidden=false;
    try{await navigator.clipboard.writeText(zoneTexte.value);copier.textContent='Texte copié : collez-le dans votre IA';}catch{zoneTexte.select();copier.textContent='Copiez le texte ci-dessous';}}});
  if(m.carte)d.append(el('button',{type:'button',textContent:'J’ai déjà une carte',onclick:()=>{mode(true,commune.nom);form.scrollIntoView({block:'center'});}}));
  d.append(lien('Envoyer mes photos',`mailto:${MAIL}?subject=${encodeURIComponent(sujet)}&body=${encodeURIComponent(corps)}`),copier,
    prises.has(m.id)?lien('Rejoindre la personne qui s’en occupe',prises.get(m.id)):lien('Je la réserve',`https://github.com/${DEPOT}/issues/new?title=${encodeURIComponent(sujet)}&body=${encodeURIComponent('Je m’en occupe. Première image prévue le : ')}`),
    el('button',{type:'button',textContent:'Partager',onclick:async e=>{const url=`${location.origin}${location.pathname}?commune=${commune.code}&m=${m.id}`;
      try{navigator.share?await navigator.share({title:sujet,url}):(await navigator.clipboard.writeText(url),e.target.textContent='Lien copié');}catch{}}}),zoneTexte);
  return d;
}
function dessine(ouvre){
  const f=sansAccent(filtre.value.trim()), vus=missions.filter(m=>sansAccent(m.nom+' '+m.detail).includes(f));
  if(ouvre){const i=vus.findIndex(m=>m.id===ouvre);if(i>=montre)montre=i+1;}
  liste.replaceChildren(...vus.slice(0,montre).map(m=>{
    const li=el('li'), b=el('button',{type:'button'},el('span',{},m.nom,el('small',{textContent:m.detail})),...(prises.has(m.id)?[el('span',{className:'etat prise',textContent:'Réservé'})]:m.etat?[el('span',{className:'etat',textContent:m.etat})]:[]));
    const bascule=()=>{const v=li.querySelector('.ct-voies');v?v.remove():li.append(voies(m));b.setAttribute('aria-expanded',String(!v));};
    b.setAttribute('aria-expanded','false'); b.onclick=bascule; li.append(b); if(m.id===ouvre){bascule();setTimeout(()=>li.scrollIntoView({block:'center'}));} return li;
  }));
  plus.hidden=vus.length<=montre;
}
const form=$('#connecter');
function mode(connecte,nom){form.hidden=!connecte;$('#creer').hidden=connecte;$('#c-connecter').setAttribute('aria-pressed',String(connecte));$('#c-creer').setAttribute('aria-pressed',String(!connecte));
  if(nom)form.elements.commune.value=nom;
  if(connecte)queueMicrotask(majIa);
  const u=new URL(location.href);connecte?u.searchParams.set('mode','connecter'):u.searchParams.delete('mode');history.replaceState(null,'',u);}
$('#c-creer').onclick=()=>mode(false);
$('#c-connecter').onclick=()=>mode(true,commune?.nom);
const jonction=()=>{const v=n=>form.elements[n].value.trim();return `Connecte ma carte existante à OpenWorldFrance. Ne la reconstruis pas et ne réécris pas mon code.
${v('commune')?`\nCommune ou territoire : ${v('commune')}`:''}${v('auteur')?`\nNom à afficher : ${v('auteur')}`:''}${v('lien')?`\nMa carte : ${v('lien')}`:''}

1. Lis mon projet. Puis clone https://github.com/Open3DWorld/openworld-standard dans un dossier à part et lis docs/STANDARD.fr.md, format/openworld.schema.json et format/example.
2. Vise d'abord le palier 1 : dans un dossier openworld-fiche/, écris openworld.json (version 2) avec ma commune, son code INSEE, mon lien (map.demo ou map.code), les licences et chaque source de données avec sa nature. Aucun modèle 3D ni code public n'est nécessaire à ce palier.
3. Vérifie : node tools/validate.mjs <chemin du dossier>
4. Ensuite, dis-moi ce qu'il faudrait pour le palier 2 (un .glb et son repère) ou 3 (terrain calé sur l'IGN), et ne le fais que si je te le demande.
5. N'invente rien : si tu ignores une source ou une licence, demande-moi. Signale tout ce dont la licence interdit la redistribution (Google Maps, ressources de jeux).
6. Montre-moi la fiche et attends mon accord avant d'envoyer. Ensuite, prépare la demande, avec la fiche collée dans le texte : https://github.com/${DEPOT}/issues/new?template=connecter.yml (contribution : https://github.com/${DEPOT}/blob/main/CONTRIBUTING.md)

La carte est relue puis rattachée à la main.`;};
const zoneIa=$('#ia-texte'), majIa=()=>{zoneIa.value=jonction();};
form.addEventListener('input',majIa);
$('#ia').onclick=async e=>{majIa();try{await navigator.clipboard.writeText(zoneIa.value);e.target.textContent='Texte copié : collez-le dans votre IA';}catch{zoneIa.select();e.target.textContent='Copiez le texte ci-dessous';}};
form.onsubmit=e=>{e.preventDefault();
  const f=Object.fromEntries(new FormData(form)), titre=`[Carte] ${f.commune} (${f.auteur})`;
  if(e.submitter?.value==='github'){
    const q=new URLSearchParams({template:'connecter.yml',title:titre,commune:f.commune,projet:`Carte de ${f.commune} par ${f.auteur}`,code:f.lien});
    window.open(`https://github.com/${DEPOT}/issues/new?${q}`,'_blank','noopener');
  }else location.href=`mailto:${MAIL}?subject=${encodeURIComponent(titre)}&body=${encodeURIComponent(`Ma carte : ${f.lien}\nCommune ou territoire : ${f.commune}\nNom à afficher : ${f.auteur}\n\nJe confirme en être l'auteur et j'accepte la clause de contribution : https://github.com/${DEPOT}/blob/main/CONTRIBUTING.md`)}`;
};
filtre.oninput=()=>{montre=12;dessine();};
plus.onclick=()=>{montre+=24;dessine();};
const p=new URLSearchParams(location.search), code=p.get('commune');
for(const [cle,champ] of [['nom','commune'],['lien','lien']])if(p.get(cle))form.elements[champ].value=p.get(cle).slice(0,300);
if(p.get('mode')==='connecter')mode(true);
if(/^(\d{5}|2[AB]\d{3})$/.test(code||''))json(`https://geo.api.gouv.fr/communes/${code}?fields=nom,code`).then(c=>choisir(c,p.get('m'))).catch(()=>{});
