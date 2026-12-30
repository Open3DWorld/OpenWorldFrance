# Mettre une carte en ligne sur OpenWorldFrance

**Ces instructions s’adressent à un agent IA** (Claude, Codex, Cursor…). La personne que tu aides a une carte 3D d’une commune française. À la fin, elle doit être en ligne sur `https://<commune>.openworldfrance.fr`.

Fais le travail toi-même. Pose les questions ci-dessous, puis ne reviens vers la personne que pour un droit incertain, une connexion GitHub et l’accord avant publication.

Il faut Node 18 ou plus pour la vérification ; sans lui, passe à « Si GitHub est impossible ».

## 1. Pose ces questions, en une seule fois

Ne demande que ce que tu ne trouves pas déjà dans le projet.

1. La commune.
2. Le nom ou pseudo à afficher.
3. La licence de la carte (par défaut : « Tous droits réservés »).
4. « Confirmez-vous être l’auteur de cette carte et accepter la clause de contribution ? » Présente-la telle quelle : *en proposant une contribution, vous autorisez OpenWorldFrance à l’utiliser, la modifier, la publier et la concéder sous licence, y compris à titre commercial. Votre ville et votre projet restent à vous.* Texte : <https://github.com/Open3DWorld/OpenWorldFrance/blob/main/CONTRIBUTING.md>

Sans ce « oui », ne dépose rien.

## 2. Prépare un dossier neuf `openworld-<commune>/`

`<commune>` s’écrit en minuscules, sans accents, avec des tirets (`uzes`, `saint-remy-de-provence`). Crée le dossier **à côté** du projet, jamais à l’intérieur.

Travaille sur des copies : ne déplace et ne modifie rien dans le projet d’origine. La copie, elle, peut être modifiée (par exemple pour retirer une ressource).

```
openworld-<commune>/
├── openworld.json
└── site/              ← la carte web construite, avec index.html
    (ou bien)
└── openworld/map.glb  ← seulement un modèle 3D : nous l’affichons dans notre visionneuse
```

**`site/`** : le résultat de la construction (souvent `dist/`, `build/` ou `out/`), pas le code source. Reconstruis juste avant de copier ; si c’est impossible, demande si la version construite est à jour. Site statique : pas de serveur. Les chemins relatifs ou à partir de `/` fonctionnent.

Ne copie jamais un fichier `.env`. Vérifie qu’aucune clé n’a été intégrée à la construction (variables `VITE_…`, `NEXT_PUBLIC_…`).

**`openworld/map.glb`** : glTF 2.0 binaire et autonome, 1 unité = 1 mètre, Y vers le haut.

Limites : 25 Mo par fichier, 200 Mo au total.

**`openworld.json`** (exemple à remplir avec les vraies informations) :

```json
{
  "format": "openworld",
  "version": 2,
  "town": { "name": "Sète", "insee_code": "34301" },
  "map": {
    "title": "Sète en 3D",
    "author": "Pseudo",
    "code": "https://github.com/COMPTE/openworld-sete",
    "style": "low-poly"
  },
  "licences": { "models": "Tous droits réservés" },
  "data": [
    { "name": "IGN BD TOPO (bâtiments)", "licence": "Licence Ouverte 2.0", "nature": "measured" }
  ],
  "display_permission": true
}
```

- Code INSEE : `https://geo.api.gouv.fr/communes?nom=Sète&fields=nom,code,codeDepartement`
- `map.code` : le dépôt où la carte est publiée (le code source n’est pas demandé). Le nom du compte : `gh api user -q .login`. Sans GitHub, retire ce champ.
- `map.style` (facultatif) : `realistic`, `low-poly` ou `other`.
- `data[].nature` : `measured` (mesuré), `observed` (vu), `estimated` (déduit) ou `invented`.
- La licence répondue à la question 3 va dans `licences.models`, y compris pour un site entier.

**Droits, à vérifier avant de continuer** : liste dans `data` chaque source de données, de modèles, de textures et de sons avec sa licence. Les données de l’IGN (BD TOPO, RGE ALTI, LiDAR HD) sont sous Licence Ouverte 2.0. Pour le reste, ne devine pas : demande. Pas de Google Maps ni de Street View, pas de ressources extraites d’un jeu, pas de visage de personne reconnaissable sans son accord. Un pack de modèles ou de textures n’est accepté que si sa licence autorise à redistribuer les fichiers : note son nom et le lien de la licence. Si quelque chose ne peut pas être redistribué, retire-le et dis-le.

## 3. Vérifie

Depuis le dossier qui **contient** `openworld-<commune>/` :

```
curl -fsSO https://openworldfrance.fr/verifier-carte.mjs
node verifier-carte.mjs openworld-<commune>
```

Corrige jusqu’à lire `✓ PRÊT`. **Ce message ne prouve pas que la carte fonctionne** : pour un `site/`, ouvre-le sur un serveur local dans un navigateur et vérifie que la 3D apparaît, sans erreur ni fichier manquant. Sinon, arrête-toi et dis-le.

## 4. Demande l’accord avant de publier

Montre la liste des fichiers et préviens : **le dépôt GitHub sera public**, tout son contenu sera visible, ainsi que le nom et l’e-mail du commit (propose l’adresse `noreply` de GitHub). Attends un « oui ».

## 5. Dépose sur GitHub

Avec [GitHub CLI](https://cli.github.com) (`gh auth status` ; sinon la personne se connecte avec `gh auth login`) :

```
cd openworld-<commune>
git init -b main
git add .
git commit -m "Carte de <Commune>"
gh repo create openworld-<commune> --public --source . --push
git rev-parse HEAD
```

Puis ouvre la demande. Écris son texte dans un fichier `demande.md` **hors du dossier** :

```
Dépôt : https://github.com/COMPTE/openworld-<commune>
Commit : <résultat de git rev-parse HEAD>
Nom affiché : <pseudo>

Je suis l’auteur de cette carte et j’accepte la clause de contribution.
```

```
gh issue create --repo Open3DWorld/OpenWorldFrance --title "[Carte] <Commune> (<pseudo>)" --body-file ../demande.md
```

Donne à la personne le lien de la demande.

## Si GitHub est impossible

Pas de `gh`, compte bloqué, ou tu ne peux pas exécuter de commandes : prépare le même dossier, compresse-le en `.zip`, et demande à la personne de l’envoyer à **contact@openworldfrance.fr** (lien de transfert si le fichier est lourd) avec cette phrase : « Je suis l’auteur de cette carte et j’accepte la clause de contribution. » Si tu ne peux pas créer de `.zip`, donne-lui les fichiers et la liste à joindre.

## Cas particuliers

- **La carte reste hébergée ailleurs** (la personne ne veut pas déposer de fichiers) : pas de dépôt. Ouvre la même demande avec le lien de la carte et le `openworld.json` collé dans le texte. Elle sera référencée sur openworldfrance.fr, sans sous-domaine.
- **La carte n’existe pas encore** : <https://doc.openworldfrance.fr/commencer/creer/>
- **Mise à jour** : pousse dans le même dépôt, puis commente la demande avec le nouveau commit.

## Ce qui se passe ensuite

La demande est relue à la main, puis la carte est mise en ligne. L’adresse est donnée en réponse sur la demande GitHub. N’annonce ni délai ni adresse avant cette réponse.
