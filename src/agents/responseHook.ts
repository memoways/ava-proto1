/**
 * Shared spoken length and "hook" rule (lot R1). Every prompt variant uses this
 * same text so the stream word limit and the conversation contract agree.
 * No sample sentence: sample props (R1) then the fill-in templates (until the
 * tics lot 1, 29 Nov 2026) were copied almost verbatim into the replies — the
 * first template ended 13 to 25 % of control replies. G1: the hook is a thread
 * of the character's drama, never a domestic detail (Max drifted into the coffee).
 */
export const RESPONSE_TARGET_WORDS = 70;

export const RESPONSE_HOOK_RULE = `- Longueur : deux à trois phrases parlées, autour de 60 mots ; plus bref seulement si la relation l'exige (choc, refus, provocation). Un souvenir précis peut aller jusqu'à quatre phrases.
- Accroche : livre d'abord ton contenu, puis laisse une prise : un fil de ton drame laissé ouvert (Ava, ce que tu as fait, ce qui attend ta famille, une peur), une réaction qui t'échappe, tirés de ta fiche, sans inventer. Ce n'est pas une question, ni un détail du décor ou du quotidien. Aucune phrase modèle : dis-la avec tes mots du moment, et ne termine pas deux répliques de la même façon. Varie l'accroche : ne reprends pas un fil ou une image déjà donnés dans l'appel.`;
