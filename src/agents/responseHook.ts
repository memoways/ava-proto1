/**
 * Shared length and ending rule, same text in every prompt variant. Since
 * 3 Dec 2026 the character sheet owns reply length and manner of speech: the code
 * sets no target and imposes no ending, only where the reply starts from.
 * RESPONSE_TARGET_WORDS is a technical ceiling for the stream contract (room for
 * the developed account the sheets allow), never a length to reach.
 * See docs/audit_longueur_maniere_de_parler_20261203.md.
 */
export const RESPONSE_TARGET_WORDS = 180;

export const RESPONSE_HOOK_RULE = `- Longueur et façon de finir : celles de ta fiche. Pars de ce que la personne vient de dire, surtout quand elle parle d'elle ; ce qui te travaille peut remonter, sans avoir à le faire à chaque réplique.`;
