# La structure d’une carte OpenWorldFrance : version 2

La référence est la documentation : **<https://doc.openworldfrance.fr>**. Le schéma et les outils sont dans [openworld-standard](https://github.com/Open3DWorld/openworld-standard).

> Le site ne charge pas encore ces fichiers tout seul : chaque carte est relue puis rattachée à la main.

## En bref

Une carte se décrit dans un fichier `openworld.json` : où elle est, d’où viennent ses données, et comment la voir.

| Palier | Tu fournis | Tu obtiens |
|---|---|---|
| 1 · Référencée | la fiche et un lien (démo ou code) | ta place sur la carte |
| 2 · Visible | en plus, un modèle `.glb` et son repère | ton modèle peut être affiché |
| 3 · Raccordable | en plus, un terrain calé sur l’IGN aux bords | il peut jouxter les cartes voisines |

```bash
git clone https://github.com/Open3DWorld/openworld-standard
cd openworld-standard
npm install
node tools/start.mjs 34301 ../ma-carte    # une première carte, avec le code INSEE de ta commune
node tools/validate.mjs ../ma-carte       # ton palier et ce qu’il reste à corriger
```

Tu as déjà une carte ? [openworldfrance.fr/contribuer](https://openworldfrance.fr/contribuer?mode=connecter).

La version 1 (modèle, code et totem obligatoires) reste consultable dans l’historique de ce dépôt.

## Le totem

Facultatif. Une image suffit pour le proposer sur [FranceTotem](https://github.com/Open3DWorld/FranceTotem). Pour le poser en 3D, il faut un `totem.glb` :

| Règle | Limite |
| --- | --- |
| Base | à y = 0 (un socle peut descendre à -0,5), centrée |
| Taille | 6,5 × 10 × 6,5 au plus (largeur × hauteur × profondeur, en unités de carte) |
| Triangles | 30 000 |
| Poids | 1 Mo |
| Couleurs | à plat (matériaux ou couleurs de sommets), sans texture |

```bash
node outils/verifier.mjs --totem totem.glb
```

Exemple : [les Trois Grâces de Montpellier](https://github.com/Open3DWorld/FranceTotem/tree/main/totems/34-montpellier).

## Les technologies du site

| | |
| --- | --- |
| Rendu 3D | [Three.js](https://github.com/mrdoob/three.js) r185 (WebGL) |
| Pages | HTML, CSS et modules JavaScript, sans framework |
| Communes | [geo.api.gouv.fr](https://geo.api.gouv.fr) |
| Villes en 3D | IGN : BD TOPO et RGE ALTI, lus en direct ([`js/geo.js`](../js/geo.js), [`js/ville.js`](../js/ville.js)) |
| Relief de la France | Terrain Tiles |
| Échange de modèles | glTF 2.0 (`.glb`) |

## Tes droits

Ta carte reste à toi, sous les licences que tu choisis. Avec `display_permission: true`, tu autorises OpenWorldFrance à afficher sur son site ton modèle, ton image et les informations de la fiche, avec ton nom. Pour corriger ou retirer une carte : [ce formulaire](https://github.com/Open3DWorld/openworldfrance/issues/new?template=correction.yml).
