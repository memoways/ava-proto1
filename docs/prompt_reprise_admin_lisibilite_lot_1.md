# Prompt de reprise : lot 1, socle commun de l'admin et Réglages GM

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : l'admin prend toute la largeur de l'écran, et Réglages GM est rangé par enjeu : une barre de
version en haut, l'essentiel déplié, les textes et les réglages experts repliés, le test et l'aperçu à droite.
**Pourquoi** et **enjeu** : c'est l'écran le plus pénible aujourd'hui (long défilement, on ne sait pas quoi toucher).
Ce lot pose aussi les briques réutilisées par les lots suivants. Sans lui, chaque panneau resterait rangé à sa façon.
**Quand** : maintenant, quand tu veux ; aucun autre lot n'en dépend côté données.
**Avant de le lancer** : rien à faire.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_admin_lisibilite.md (principes communs et lot 1), puis réalise ce lot, et seulement ce lot :
socle commun de mise en page de l'admin et réorganisation de Admin › Expérience › Réglages GM.

État au 11 décembre 2026 : main contient le plan (lot 0, docs). Admin enfermée dans max-w-7xl (src/pages/Admin.tsx).
Réglages GM : src/components/GameMasterSettingsTab.tsx (832 lignes), colonne Versions de 280 px, un seul bloc déplié ;
chaque réglage porte déjà un niveau <Hint level="essentiel|secondaire|expert">. Repli existant à réutiliser si utile :
src/components/admin/SettingsFold.tsx ; garde de changements non enregistrés : src/components/admin/unsaved/.

Périmètre :
1. Conteneur admin élargi (max-w-[1800px]), sans casser les autres onglets.
2. src/components/admin/layout/ : AdminPanelHeader, AdminSection (titre, une ligne, repli, compteur de réglages
   modifiés par rapport au défaut), AdminActionBar (barre collante « N changements · Réinitialiser · Enregistrer »).
3. Réglages GM dans l'ordre du plan : barre de version (sélecteur au lieu de la colonne), Essentiel, Comportement
   du personnage, Textes envoyés (replié, nombre de caractères), Expert (replié), colonne de droite collante
   ≥ 1 280 px avec « Test sans effet réel » et « Ce que reçoit le GM ». Encadré « réglage de départ conseillé »
   replié sous « Par où commencer ». Une ligne d'aide visible au plus par section, le reste en infobulle.

Limites : aucun changement de comportement, de clé, de valeur par défaut, de version GM ni d'URL ; aucune migration,
aucune écriture Notion hors tâche ; ne pas toucher aux autres panneaux (lots 2 à 5). Garder les data-testid utilisés
par les tests.

Validations : lint, tests (dont GameMasterSettingsTab et Admin.navigation) ; tests ajoutés pour AdminSection
(repli, compteur) ; vérifier qu'un brouillon enregistré sans modification n'écrit rien. Captures avant / après à
1 920 px sur le serveur local (port 8080, panneau Navigateur déjà connecté en admin), jointes à la PR. Critère :
l'essentiel tient sans défilement à 1 920 × 1 080.

Livraison selon CLAUDE.md et AGENTS.md (branche du lot, PR, CI verte sur le HEAD exact, garde ship-pr.mjs, nettoyage),
STORY / CHANGELOG / HANDOFF / docs/etat_courant.md à jour dans la branche, puis écrire
docs/prompt_reprise_admin_lisibilite_lot_2.md (Cinématiques et Extraits) avec la même explication avant le bloc,
et s'arrêter : un lot, puis stop.
```
