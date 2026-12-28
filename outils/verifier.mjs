#!/usr/bin/env node
// Vérifie un totem (docs/STRUCTURE.md).
//   node outils/verifier.mjs --totem totem.glb
import fs from "node:fs";
import path from "node:path";
import { lireGlb } from "./glb.mjs";

const TOTEM = { octets: 1e6, triangles: 30000, cote: 6.5, haut: 10 };
const args = process.argv.slice(2), erreurs = [], avis = [];
const nb = (v) => Math.round(v).toLocaleString("fr-FR");
const fin = (ok) => {
  for (const e of erreurs) console.log("✗", e);
  for (const a of avis) console.log("!", a);
  console.log(erreurs.length ? `\n${erreurs.length} point(s) à corriger.` : `✓ ${ok}`);
  process.exit(erreurs.length ? 1 : 0);
};
const poids = (m, max) => {
  if (m.externes) erreurs.push("le .glb appelle des fichiers extérieurs : intègre les textures et les données dedans");
  if (m.refusees.length) erreurs.push(`exporte sans compression ni instanciation : ${m.refusees.join(", ")}`);
  if (m.octets > max.octets) erreurs.push(`fichier trop lourd : ${(m.octets / 1e6).toFixed(1)} Mo (maximum ${max.octets / 1e6} Mo)`);
  if (!m.triangles) erreurs.push("aucun triangle dans le modèle");
  if (m.triangles > max.triangles) erreurs.push(`trop de triangles : ${nb(m.triangles)} (maximum ${nb(max.triangles)})`);
};

if (args[0] === "--totem") {
  try {
    const m = lireGlb(args[1]), [x0, y0, z0] = m.min, [x1, y1, z1] = m.max;
    poids(m, TOTEM);
    if (y0 < -0.5 || y0 > 0.05) erreurs.push(`la base doit être à y = 0, socle enterré de 0,5 au plus (ici ${y0.toFixed(2)})`);
    if (m.textures) erreurs.push("pas de texture sur un totem : des couleurs à plat (matériaux ou couleurs de sommets)");
    if (Math.abs(x0 + x1) > 0.4 || Math.abs(z0 + z1) > 0.4) erreurs.push("le totem doit être centré sur l'origine");
    if (x1 - x0 > TOTEM.cote || z1 - z0 > TOTEM.cote || y1 - y0 > TOTEM.haut) erreurs.push(`trop grand : ${(x1 - x0).toFixed(1)} × ${(y1 - y0).toFixed(1)} × ${(z1 - z0).toFixed(1)} (maximum ${TOTEM.cote} × ${TOTEM.haut} × ${TOTEM.cote})`);
    fin(`Totem conforme : ${nb(m.triangles)} triangles, ${nb(m.octets / 1000)} Ko.`);
  } catch (e) { erreurs.push(e.message); fin(); }
}

console.log("Une carte se vérifie avec la version 2 du standard :\n  https://github.com/Open3DWorld/openworld-standard  →  node tools/validate.mjs <dossier>\n  https://doc.openworldfrance.fr/reference/verifier/");
process.exit(1);
