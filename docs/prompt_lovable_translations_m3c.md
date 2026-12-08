# À coller dans le chat Lovable — traductions communes (lot M3c)

Une seule fois, après la fusion de la PR M3c sur main. Coller tout le bloc.

```
Applique à la base du projet, telles quelles et dans cet ordre, les deux migrations
déjà présentes dans le dépôt :
1. supabase/migrations/20261208170000_translations_global.sql
2. supabase/migrations/20261208170100_translations_global_validate_en.sql
Ne modifie aucun code, aucun réglage et aucune Edge Function, et ne publie pas le site.
Si la première migration s'arrête sur « Traductions en double », n'applique pas la
seconde et donne-moi le message. Ensuite, donne-moi le résultat de :
select locale, status, count(*) from public.translations_global group by 1, 2 order by 1, 2;
```

Résultat attendu : `en | validated | 166`.

Les migrations copient les lignes de `translations` dans `translations_global` (valeur,
origine, source et dates gardées), puis passent les textes anglais en « Validé »
(instruction d'Ulrich du 8 décembre). L'ancienne table reste intacte.

## Correctif (après les deux migrations ci-dessus)

Un visiteur sans session recevait « permission denied » en lisant `translations_global`. Coller tout le bloc.

```
Applique à la base du projet, telle quelle, la migration déjà présente dans le dépôt :
supabase/migrations/20261208180000_translations_global_anon_read.sql
Ne modifie aucun code, aucun réglage et aucune Edge Function, et ne publie pas le site.
Ensuite, donne-moi le résultat de :
select policyname, roles from pg_policies where tablename = 'translations_global' order by 1;
```

Résultat attendu : `authenticated` partout, sauf « Public read validated global translations » (`public`).
Ne pas rejouer ensuite la première migration seule : elle recrée les anciennes règles.
