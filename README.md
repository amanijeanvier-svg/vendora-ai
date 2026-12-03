# VENDORA AI
Marketplace et assistant commercial pour les commerçants de Côte d'Ivoire et d'Afrique francophone.

## Organisation
- **Site publié (racine)** : `index.html`, `sw.js`, `manifest.webmanifest`, `robots.txt`, `sitemap.xml`, `_headers`, `icon-*.png`, `apple-touch-icon.png`, `vendora-control.js`, `vendora-control.css`, `vendora-abonnement.js` (tous À LA RACINE, sans sous-dossier).
- **`supabase/`** : `migrations/` (à installer une à une), `retours_arriere/` (003–007, 07c, 07e), `verifications/` (dont `VERIFIER_DROITS_07a.sql`), `installateurs/` (fichiers regroupés, identiques aux migrations), `diagnostics/` (lecture seule), `functions/` (VENDORA CONTROL), `brouillons/` (NE PAS EXÉCUTER), `historique/` (code des 29 fonctions existantes).
- **`tests/`** : tests SQL (`tests/sql/run_all.sh`, PostgreSQL local uniquement) et navigateur ; `npm run check`.
- **`brouillons/`** : code prévu pour plus tard, non branché.
- **`docs/`** : `LISEZ-MOI-D-ABORD.md`, `ETAT_DES_LIEUX_ETAPE_0.md`, `ETAT_DU_PROJET.md`, `FEUILLE_DE_ROUTE.txt`, hébergement, paiements.
À publier sur GitHub : uniquement le site (racine). `supabase/`, `docs/`, `tests/`, `brouillons/` n'ont pas besoin d'être publiés.
