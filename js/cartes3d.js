// quatre objets 3D pour la section « objectif » : un seul contexte WebGL, rendu recopié dans chaque carte visible
import * as T from "../vendor/three.module.min.js";

const cartes = [...document.querySelectorAll("[data-obj]")];
const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
let R = null;
const moteur = () => {
  if (R) return R;
  R = new T.WebGLRenderer({ antialias: true, alpha: true });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  return R;
};
const lam = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
const bloc = (w, h, d, dessus, x = 0, y = 0, z = 0) => {
  const cote = lam("#b98a5e");
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), [cote, cote, lam(dessus), cote, cote, cote]);
  m.position.set(x, y - h / 2, z); m.receiveShadow = true; return m;
};

async function modele(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url);
  const buf = await res.arrayBuffer(), n = new DataView(buf).getUint32(0, true);
  const H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  const tl = new T.TextureLoader();
  const tex = await Promise.all(H.tex.map(async (t) => {
    const x = await tl.loadAsync(t.url);
    x.colorSpace = T.SRGBColorSpace; x.wrapS = t.ws; x.wrapT = t.wt; x.repeat.fromArray(t.r); x.offset.fromArray(t.o); x.anisotropy = 4;
    return x;
  }));
  const g = new T.Group();
  const at = (Type, o, size, norm) => new T.BufferAttribute(new Type(buf, base + o[0], o[1]), size, norm);
  for (const q of H.parts) {
    const geo = new T.BufferGeometry(), M = q.mat;
    geo.setAttribute("position", at(Int16Array, q.p, 3, true));
    geo.setAttribute("normal", at(Int8Array, q.n, 3, true));
    if (q.u) geo.setAttribute("uv", at(Float32Array, q.u, 2));
    if (q.c) geo.setAttribute("color", at(Uint8Array, q.c, 3, true));
    const mesh = new T.Mesh(geo, lam(M.c, { map: M.t == null ? null : tex[M.t], transparent: M.tr, opacity: M.op, alphaTest: M.at, side: M.s, vertexColors: M.vc, flatShading: !!M.f, depthWrite: !M.tr }));
    mesh.castShadow = !M.tr; mesh.receiveShadow = true; g.add(mesh);
  }
  g.scale.setScalar(H.m);
  return [g, H];
}

/* relief LiDAR HD de l'IGN habillé d'une ou deux photos aériennes (289 × 289 points) */
async function relief(o, { bin, photos, demi, exag, flanc }) {
  const G = 289, L = 100;
  const img = (u) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u; });
  const [buf, ...vues] = await Promise.all([fetch(bin).then((r) => { if (!r.ok) throw new Error(bin); return r.arrayBuffer(); }), ...photos.map(img)]);
  const h = new Uint16Array(buf), Y = (m) => (m * L * exag) / (2 * demi);
  const cv = document.createElement("canvas"); cv.width = cv.height = 1024;
  const c2 = cv.getContext("2d");
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  const peindre = (k) => { c2.globalAlpha = 1; c2.drawImage(vues[0], 0, 0, 1024, 1024); if (vues[1]) { c2.globalAlpha = k; c2.drawImage(vues[1], 0, 0, 1024, 1024); } tex.needsUpdate = true; };
  peindre(0);
  const geo = new T.PlaneGeometry(L, L, G - 1, G - 1); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position; let min = 1e9;
  for (let i = 0; i < pos.count; i++) { const y = Y(h[i] / 20 - 100); pos.setY(i, y); min = Math.min(min, y); }
  geo.computeVertexNormals();
  o.objet.add(new T.Mesh(geo, lam("#ffffff", { map: tex })));
  const pied = min - 5, flancs = [];
  const bord = (idx) => { for (let a = 0; a < G - 1; a++) { const i = idx(a), j = idx(a + 1), p = [pos.getX(i), pos.getY(i), pos.getZ(i)], q = [pos.getX(j), pos.getY(j), pos.getZ(j)]; flancs.push(...p, p[0], pied, p[2], ...q, ...q, p[0], pied, p[2], q[0], pied, q[2]); } };
  bord((a) => a); bord((a) => (G - 1) * G + a); bord((a) => a * G); bord((a) => a * G + G - 1);
  const f = new T.BufferGeometry(); f.setAttribute("position", new T.Float32BufferAttribute(flancs, 3)); f.computeVertexNormals();
  o.objet.add(new T.Mesh(f, lam(flanc, { side: T.DoubleSide, flatShading: true })));
  o.objet.position.y = -pied;
  o.ombres = false;
  return { L, Y, pied, peindre };
}

/* ---- les quatre scènes ---- */
const scenes = {
  async glacier(o) {
    const G = 193, L = 100;
    const img = (u) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u; });
    const [buf, avant, apres] = await Promise.all([fetch("a/glacier3d.bin").then((r) => r.arrayBuffer()), img("a/glacier3d-1950.webp"), img("a/glacier3d-now.webp")]);
    const h = new Uint16Array(buf), Y = (m) => ((m - 2300) / 4000) * L * 1.15;
    const cv = document.createElement("canvas"); cv.width = cv.height = 1024;
    const c2 = cv.getContext("2d");
    const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const peindre = (k) => { c2.globalAlpha = 1; c2.drawImage(avant, 0, 0, 1024, 1024); c2.globalAlpha = k; c2.drawImage(apres, 0, 0, 1024, 1024); tex.needsUpdate = true; };
    peindre(0);
    const geo = new T.PlaneGeometry(L, L, G - 1, G - 1); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position; let bas = 1e9;
    for (let i = 0; i < pos.count; i++) { const y = Y(h[i]); pos.setY(i, y); bas = Math.min(bas, y); }
    geo.computeVertexNormals();
    o.objet.add(new T.Mesh(geo, lam("#ffffff", { map: tex })));
    const pied = bas - 7, flancs = [];
    const bord = (idx) => { for (let a = 0; a < G - 1; a++) { const i = idx(a), j = idx(a + 1), p = [pos.getX(i), pos.getY(i), pos.getZ(i)], q = [pos.getX(j), pos.getY(j), pos.getZ(j)]; flancs.push(...p, p[0], pied, p[2], ...q, ...q, p[0], pied, p[2], q[0], pied, q[2]); } };
    bord((a) => a); bord((a) => (G - 1) * G + a); bord((a) => a * G); bord((a) => a * G + G - 1);
    const f = new T.BufferGeometry(); f.setAttribute("position", new T.Float32BufferAttribute(flancs, 3)); f.computeVertexNormals();
    o.objet.add(new T.Mesh(f, lam("#9a9187", { side: T.DoubleSide, flatShading: true })));
    o.objet.position.y = -pied;
    o.vue = { yaw: 0.28, amp: 0.32, pitch: 0.72 };
    o.ombres = false;
    let k = 0, but = 0, t = 0;
    o.etat = (i) => { but = i; };
    o.anime = (dt) => {
      if (!o.touche && !calme) { t += dt; const v = Math.floor(t / 3.2) % 2; if (v !== but) { but = v; o.marque(v); } }
      if (k !== but) { k = but > k ? Math.min(1, k + dt * 1.6) : Math.max(0, k - dt * 1.6); peindre(k); }
    };
  },

  async rhino(o) {
    const [m] = await modele("models/rhino.bin");
    o.objet.add(m, bloc(21, 2.2, 21, "#e4dcc9"));
    o.objet.position.y = 2.2;
    o.vue = { yaw: 0.9, amp: 0.7, pitch: 0.24 };
    const teintes = [], mats = [];
    m.traverse((c) => { if (c.isMesh) { mats.push(c.material); teintes.push(c.material.color.clone()); } });
    const cuivre = new T.Color("#c08a58");
    const spot = new T.PointLight("#ffd9a8", 0, 80, 1.5); spot.position.set(14, 22, 12); o.scene.add(spot);
    const dos = new T.PointLight("#7f9cff", 0, 80, 1.5); dos.position.set(-16, 12, -14); o.scene.add(dos);
    let k = 0, but = 0;
    o.etat = (i) => { but = i; };
    o.anime = (dt) => {
      if (k === but) return;
      k = but > k ? Math.min(1, k + dt * 1.8) : Math.max(0, k - dt * 1.8);
      o.ciel.intensity = 2.1 - 1.7 * k; o.soleil.intensity = 1.7 - 1.3 * k;
      spot.intensity = 620 * k; dos.intensity = 420 * k;
      mats.forEach((x, i) => x.color.copy(teintes[i]).lerp(cuivre, k));
      o.el.classList.toggle("nuit", k > 0.5);
    };
  },

  async maree(o) {
    const R2 = await relief(o, { bin: "a/msm.bin", photos: ["a/msm-now.webp"], demi: 270, exag: 1.15, flanc: "#a89b86" });
    const { L, Y } = R2;
    const eau = new T.Mesh(new T.BoxGeometry(L * 0.999, 1, L * 0.999), new T.MeshLambertMaterial({ color: "#2f86b8", transparent: true, opacity: 0.82, depthWrite: false }));
    o.objet.add(eau);
    o.vue = { yaw: 0.5, amp: 0.5, pitch: 0.5 };
    // niveaux en mètres (altitude IGN) : sable découvert, puis grande marée
    const bas = 1.2, haut = 7;
    let k = 0, but = 0, t = 0;
    const poser = () => { const n = Y(bas + (haut - bas) * k * k * (3 - 2 * k)), pied = R2.pied; eau.scale.y = n - pied; eau.position.y = (n + pied) / 2; eau.visible = k > 0; };
    poser();
    o.etat = (i) => { but = i; };
    o.anime = (dt) => {
      if (!o.touche && !calme) { t += dt; const v = Math.floor(t / 4) % 2; if (v !== but) { but = v; o.marque(v); } }
      if (k !== but) { k = but > k ? Math.min(1, k + dt * 0.55) : Math.max(0, k - dt * 0.55); poser(); }
    };
  },

  async dune(o) {
    const R2 = await relief(o, { bin: "a/pilat.bin", photos: ["a/pilat-1950.webp", "a/pilat-now.webp"], demi: 650, exag: 2.2, flanc: "#c9ae7e" });
    o.vue = { yaw: -0.35, amp: 0.34, pitch: 0.66 };
    let k = 0, but = 0, t = 0;
    o.etat = (i) => { but = i; };
    o.anime = (dt) => {
      if (!o.touche && !calme) { t += dt; const v = Math.floor(t / 3.4) % 2; if (v !== but) { but = v; o.marque(v); } }
      if (k !== but) { k = but > k ? Math.min(1, k + dt * 1.4) : Math.max(0, k - dt * 1.4); R2.peindre(k); }
    };
  },
};

/* ---- mise en route, boucle, gestes ---- */
const etats = new Map();
/* distance pour que tout l'objet tienne dans la carte, vu sous cet angle */
function recul(o, yaw) {
  const b = o.boite, { pitch } = o.vue, tv = Math.tan((o.cam.fov * Math.PI) / 360), th = tv * o.cam.aspect;
  const f = new T.Vector3(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  const r = new T.Vector3().crossVectors(f, new T.Vector3(0, 1, 0)).normalize(), u = new T.Vector3().crossVectors(r, f);
  let dist = 0;
  for (let i = 0; i < 8; i++) {
    const p = new T.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(o.centre);
    dist = Math.max(dist, Math.abs(p.dot(r)) / th - p.dot(f), Math.abs(p.dot(u)) / tv - p.dot(f));
  }
  return dist * 1.02;
}
function cadrer(o) {
  const b = o.boite || (o.boite = new T.Box3().setFromObject(o.objet)), c = (o.centre = b.getCenter(new T.Vector3()));
  const { yaw, amp } = o.vue;
  o.dist = Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => recul(o, yaw + k * amp)));
  o.cam.near = o.dist / 20; o.cam.far = o.dist * 5;
  const s = b.getSize(new T.Vector3()).length() * 0.6;
  o.soleil.position.set(c.x - s * 0.7, c.y + s * 1.1, c.z + s * 0.8); o.soleil.target.position.copy(c);
  Object.assign(o.soleil.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: s * 4 });
  o.soleil.shadow.camera.updateProjectionMatrix();
}

async function monter(el) {
  const o = { el, ecran: el.querySelector("canvas"), scene: new T.Scene(), objet: new T.Group(), cam: new T.PerspectiveCamera(28, 4 / 3, 1, 1000), tour: 0, temps: 0, touche: false, ombres: true, pret: false };
  etats.set(el, o);
  const boutons = [...el.querySelectorAll(".seg button")];
  o.marque = (i) => boutons.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
  o.ciel = new T.HemisphereLight("#ffffff", "#b9a895", 2.1);
  o.soleil = new T.DirectionalLight("#fff0d8", 1.7);
  o.soleil.shadow.mapSize.set(1024, 1024); o.soleil.shadow.bias = -0.0006; o.soleil.shadow.normalBias = 0.05;
  o.scene.add(o.ciel, o.soleil, o.soleil.target, o.objet);
  try { await scenes[el.dataset.obj](o); } catch (e) { console.error("objet", el.dataset.obj, e); el.classList.add("vide"); return; }
  o.soleil.castShadow = o.ombres;
  o.cam.aspect = o.ecran.clientWidth / o.ecran.clientHeight || 4 / 3; cadrer(o); o.cam.updateProjectionMatrix();
  boutons.forEach((b, i) => b.addEventListener("click", () => { o.touche = true; o.marque(i); o.etat(i); o.sale = true; }));
  let x0 = null;
  o.ecran.addEventListener("pointerdown", (e) => { x0 = e.clientX; o.glisse = true; o.ecran.setPointerCapture(e.pointerId); });
  o.ecran.addEventListener("pointermove", (e) => { if (x0 === null) return; o.tour -= (e.clientX - x0) * 0.008; x0 = e.clientX; o.sale = true; });
  for (const t of ["pointerup", "pointercancel"]) o.ecran.addEventListener(t, () => { x0 = null; o.glisse = false; });
  o.pret = true; o.sale = true; el.classList.add("pret");
}

function dessiner(o, dt) {
  o.anime(dt);
  if (!calme && !o.glisse) o.temps += dt;
  const d = Math.min(devicePixelRatio, 1.75), w = Math.round(o.ecran.clientWidth * d), h = Math.round(o.ecran.clientHeight * d);
  if (!w || !h) return;
  if (o.ecran.width !== w || o.ecran.height !== h) { o.ecran.width = w; o.ecran.height = h; o.cam.aspect = w / h; cadrer(o); o.cam.updateProjectionMatrix(); }
  const M = moteur(), s = M.getSize(new T.Vector2());
  if (s.x !== w || s.y !== h) M.setSize(w, h, false);
  const yaw = o.vue.yaw + Math.sin(o.temps * 0.42) * o.vue.amp + o.tour, p = o.vue.pitch;
  const dist = o.tour ? Math.max(o.dist, recul(o, yaw)) : o.dist; // on recule seulement si le geste l'exige
  o.cam.position.set(o.centre.x + Math.sin(yaw) * Math.cos(p) * dist, o.centre.y + Math.sin(p) * dist, o.centre.z + Math.cos(yaw) * Math.cos(p) * dist);
  o.cam.lookAt(o.centre);
  M.render(o.scene, o.cam);
  const g = o.ecran.getContext("2d"); g.clearRect(0, 0, w, h); g.drawImage(M.domElement, 0, 0);
}

const vues = new Set();
let tourne = false, avant = 0;
function boucle(t) {
  if (!vues.size) { tourne = false; return; }
  requestAnimationFrame(boucle);
  if (t - avant < 32) return;
  const dt = Math.min(0.1, (t - avant) / 1000); avant = t;
  for (const el of vues) {
    const o = etats.get(el);
    if (!o || !o.pret) continue;
    if (calme && !o.sale) continue;
    dessiner(o, calme ? 1 : dt); o.sale = false;
  }
}
const proche = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { proche.unobserve(e.target); monter(e.target); } }, { rootMargin: "700px 0px" });
const visible = new IntersectionObserver((es) => {
  for (const e of es) e.isIntersecting ? vues.add(e.target) : vues.delete(e.target);
  if (vues.size && !tourne) { tourne = true; requestAnimationFrame(boucle); }
});
for (const el of cartes) { proche.observe(el); visible.observe(el); }