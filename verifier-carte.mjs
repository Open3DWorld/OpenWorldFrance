#!/usr/bin/env node
// Contrôle d'une carte avant mise en ligne sur <commune>.openworldfrance.fr. Aucune dépendance (Node 18+).
//   node verifier-carte.mjs <dossier>          lisible
//   node verifier-carte.mjs <dossier> --json   pour un programme
import fs from 'node:fs';
import path from 'node:path';

const MO = 1024 * 1024;
const MAX_FICHIER = 25 * MO, MAX_TOTAL = 200 * MO, MAX_NOMBRE = 5000;
const EXT = new Set(('html htm css js mjs json txt md svg png jpg jpeg webp avif gif ico glb gltf bin ktx2 basis hdr exr drc wasm ' +
  'woff woff2 ttf otf mp3 ogg m4a wav mp4 webm geojson csv xml webmanifest pbf mvt pmtiles b3dm i3dm pnts cmpt subtree glsl vert frag data').split(' '));
const TEXTE = new Set('html htm css js mjs json txt md svg geojson csv xml webmanifest glsl vert frag gltf'.split(' '));
const SECRETS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'clé privée'],
  [/\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{32,}/, 'clé d’API d’un service d’IA'],
  [/\b(?:ghp|gho|ghs|ghu)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{60,}/, 'jeton GitHub'],
  [/\bAKIA[0-9A-Z]{16}\b/, 'clé AWS'],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, 'clé Google'],
  [/\bsk\.eyJ[A-Za-z0-9_-]{20,}/, 'jeton secret Mapbox'],
];
const INTERDITS = /maps\.googleapis\.com|tile\.googleapis\.com|maps\.google\.com\/(?:maps\/)?vt|mt[0-3]\.google\.com|khms[0-3]\.google/i;

export function verifierFiche(f, erreurs) {
  const dire = (ok, texte) => { if (!ok) erreurs.push('openworld.json : ' + texte); };
  dire(f.format === 'openworld' && f.version === 2, '"format": "openworld" et "version": 2 sont attendus');
  dire(typeof f.town?.name === 'string' && f.town.name.trim(), 'town.name manque (nom de la commune)');
  dire(/^(\d{5}|2[AB]\d{3})$/.test(f.town?.insee_code ?? ''), 'town.insee_code doit être le code INSEE (5 caractères)');
  dire(typeof f.map?.title === 'string' && f.map.title.trim().length <= 90 && f.map.title.trim(), 'map.title manque (90 caractères au plus)');
  dire(typeof f.map?.author === 'string' && f.map.author.trim().length <= 90 && f.map.author.trim(), 'map.author manque (nom ou pseudo)');
  dire(f.licences && typeof f.licences === 'object' && Object.values(f.licences).some(Boolean), 'licences manque (ex. {"models": "Tous droits réservés"})');
  dire(Array.isArray(f.data) && f.data.length && f.data.every((d) => d?.name && d?.licence), 'data doit lister chaque source avec "name" et "licence"');
  dire(f.display_permission === true, 'display_permission doit valoir true (accord de l’auteur pour l’affichage)');
}

function parcourir(racine, dossier, liste, erreurs) {
  for (const e of fs.readdirSync(dossier, { withFileTypes: true })) {
    const complet = path.join(dossier, e.name), rel = path.relative(racine, complet).split(path.sep).join('/');
    if (e.name === '.DS_Store' || e.name === 'Thumbs.db') continue;
    if (e.isSymbolicLink()) erreurs.push(`${rel} : lien symbolique interdit`);
    else if (e.name.startsWith('.')) erreurs.push(`${rel} : fichier ou dossier caché à retirer`);
    else if (e.isDirectory()) {
      if (e.name === 'node_modules') erreurs.push(`${rel} : ne mettez pas node_modules, seulement le site construit`);
      else parcourir(racine, complet, liste, erreurs);
    } else if (e.isFile()) liste.push({ rel, complet, taille: fs.statSync(complet).size });
    if (liste.length > MAX_NOMBRE) return;
  }
}

function lireGlb(fichier, erreurs) {
  const b = fs.readFileSync(fichier);
  if (b.length < 20 || b.toString('ascii', 0, 4) !== 'glTF' || b.readUInt32LE(4) !== 2) {
    erreurs.push(`${path.basename(fichier)} : ce n’est pas un fichier glTF 2.0 binaire (.glb)`);
    return;
  }
  try {
    const j = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
    if ([...(j.buffers ?? []), ...(j.images ?? [])].some((x) => x.uri && !x.uri.startsWith('data:')))
      erreurs.push(`${path.basename(fichier)} : le modèle appelle des fichiers externes, exportez un .glb autonome`);
    if (!j.meshes?.length) erreurs.push(`${path.basename(fichier)} : aucun maillage`);
  } catch { erreurs.push(`${path.basename(fichier)} : en-tête illisible`); }
}

export async function verifier(dossier, { enLigne = true } = {}) {
  const erreurs = [], notes = [], hotes = new Set();
  const racine = path.resolve(dossier);
  const rapport = { ok: false, erreurs, notes, type: null, fichiers: [], octets: 0, hotes: [], fiche: null, commune: null };
  const dans = (rel) => {
    const p = path.resolve(racine, rel);
    if (!p.startsWith(racine + path.sep) || !fs.existsSync(p)) return null;
    return fs.realpathSync(p) === path.join(fs.realpathSync(racine), path.relative(racine, p)) ? p : null;
  };

  const chemin = dans('openworld.json');
  if (!chemin) { erreurs.push('openworld.json manque à la racine du dossier'); return rapport; }
  let fiche;
  try { fiche = JSON.parse(fs.readFileSync(chemin, 'utf8').replace(/^﻿/, '')); }
  catch (e) { erreurs.push('openworld.json n’est pas un JSON valide : ' + e.message); return rapport; }
  rapport.fiche = fiche;
  verifierFiche(fiche, erreurs);

  let fichiers = [];
  const site = dans('site');
  const relModele = fiche.models?.light ?? 'openworld/map.glb';
  const modele = typeof relModele === 'string' ? dans(relModele) : null;
  if (site && fs.statSync(site).isDirectory()) {
    rapport.type = 'site';
    parcourir(site, site, fichiers, erreurs);
    if (!fichiers.some((f) => f.rel === 'index.html')) erreurs.push('site/index.html manque');
  } else if (modele && modele.endsWith('.glb')) {
    rapport.type = 'glb';
    fichiers = [{ rel: 'map.glb', complet: modele, taille: fs.statSync(modele).size }];
  } else {
    erreurs.push('il faut soit un dossier site/ avec index.html, soit un modèle openworld/map.glb');
    return rapport;
  }

  if (fichiers.length > MAX_NOMBRE) erreurs.push(`plus de ${MAX_NOMBRE} fichiers`);
  for (const f of fichiers) {
    rapport.octets += f.taille;
    const ext = path.extname(f.rel).slice(1).toLowerCase();
    if (!EXT.has(ext)) erreurs.push(`${f.rel} : type de fichier non accepté`);
    if (f.taille > MAX_FICHIER) erreurs.push(`${f.rel} : ${(f.taille / MO).toFixed(1)} Mo, 25 Mo au plus par fichier`);
    else if (ext === 'glb') lireGlb(f.complet, erreurs);
    if (f.taille < 200 && fs.readFileSync(f.complet, 'utf8').startsWith('version https://git-lfs'))
      erreurs.push(`${f.rel} : pointeur Git LFS, déposez le vrai fichier`);
    if (TEXTE.has(ext) && f.taille <= MAX_FICHIER) {
      const t = fs.readFileSync(f.complet, 'utf8');
      for (const [motif, nom] of SECRETS) if (motif.test(t)) erreurs.push(`${f.rel} : secret détecté (${nom}), à retirer et à révoquer`);
      if (INTERDITS.test(t)) erreurs.push(`${f.rel} : appelle les tuiles Google Maps, non autorisé ici`);
      for (const m of t.matchAll(/(?:https?|wss?):\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) hotes.add(m[1].toLowerCase());
    }
  }
  if (rapport.octets > MAX_TOTAL) erreurs.push(`${(rapport.octets / MO).toFixed(0)} Mo au total, 200 Mo au plus`);
  rapport.fichiers = fichiers.map(({ rel, complet, taille }) => ({ rel, source: complet, taille }));
  rapport.hotes = [...hotes].sort();

  if (enLigne && /^(\d{5}|2[AB]\d{3})$/.test(fiche.town?.insee_code ?? '')) {
    try {
      const r = await fetch(`https://geo.api.gouv.fr/communes/${fiche.town.insee_code}?fields=nom,codeDepartement`, { signal: AbortSignal.timeout(15000) });
      if (r.status === 404) erreurs.push('town.insee_code : ce code INSEE n’existe pas');
      else if (r.ok) rapport.commune = await r.json();
      else notes.push('commune non vérifiée (service indisponible)');
    } catch { notes.push('commune non vérifiée (pas de réseau)'); }
  }
  rapport.ok = erreurs.length === 0;
  return rapport;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url))) {
  const dossier = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (!dossier) { console.log('Usage : node verifier-carte.mjs <dossier>'); process.exit(2); }
  const r = await verifier(dossier);
  if (process.argv.includes('--json')) console.log(JSON.stringify(r));
  else {
    for (const e of r.erreurs) console.log('✗ ' + e);
    for (const n of r.notes) console.log('· ' + n);
    if (r.ok) {
      console.log(`✓ PRÊT : ${r.type === 'site' ? 'site web' : 'modèle 3D'}, ${r.fichiers.length} fichier(s), ${(r.octets / MO).toFixed(1)} Mo` + (r.commune ? `, ${r.commune.nom} (${r.commune.codeDepartement})` : ''));
      if (r.hotes.length) console.log('· Adresses externes citées : ' + r.hotes.join(', '));
    }
  }
  process.exit(r.ok ? 0 : 1);
}
