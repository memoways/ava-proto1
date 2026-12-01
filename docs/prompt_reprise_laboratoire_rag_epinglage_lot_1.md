# Reprise — Laboratoire RAG : garantir les questions épinglées (lot 1)

Prompt à copier dans une nouvelle conversation, seulement si Ulrich veut ce lot.

---

Dépôt Ava (`memoways/ava-proto1`) : lire AGENTS.md, CLAUDE.md, `docs/etat_courant.md`,
`git status`, les six commits de `origin/main` et le début du CHANGELOG.

**État vérifié (1er décembre 2026).** Admin › Sessions épingle une question
(`rag_lab_pinned_questions`) ; elle alimente le menu « Questions fréquentes » de
Qualité › Laboratoire RAG (`supabase/functions/rag-question-corpus`). Lu dans le
code : l'apparition n'est pas garantie. `questionQuality` (`core.ts`) écarte aussi
les questions épinglées courtes ou vagues ; la synthèse reformule et regroupe ;
la conservation des épinglées au-delà de 20 types n'est qu'une consigne au modèle.

**Objectif.** Toute question épinglée apparaît dans le Laboratoire, avec son texte
exact, sans dépendre du modèle. Proposer d'abord le mécanisme (par exemple une liste
« Épinglées » séparée de la synthèse) et attendre l'accord d'Ulrich avant de coder.

**Invariants.** Aucun effet sur les conversations ni sur le RAG du direct ; accès
réservé aux admins ; backend par Lovable seulement (Edge Function à redéployer) ;
Notion Caractères en lecture seule ; aucune publication en production.

**Validations.** Tests de la fonction et de l'onglet, `npm run test:quality`,
`npm run test:delivery`, vérification de l'écran en local.

**Livraison.** CHANGELOG, `docs/etat_courant.md`, ce prompt actualisé, PR et fusion
par la garde. Terminer avec le prompt autonome du lot suivant, ou dire qu'aucun ne suit.
Première action : lire `rag-question-corpus/index.ts`, `core.ts` et `RAGLabTab.tsx`.
