/**
 * The 19 `cinematic_feedback` rows of 10-11 December 2026 (read only on 12 December, Lovable Ava), with the catalogue
 * titles they need. Replies are shortened; comments are kept as dictated. Used by the « Retours cinématiques » tests.
 */
import type { BoardSession, BoardVideo, FeedbackRecord } from "@/services/cinematicFeedbackBoard";

export const ULRICH = "d0fd9824-2564-4a64-96a7-503dda8d3647";
export const ROMED = "5d689afd-f19f-4235-bab5-9d4a11847319";

const S = {
  a: "5f5b5e1b-0000-4000-8000-000000000001",
  b: "578ae76f-0000-4000-8000-000000000002",
  c: "c206c164-0000-4000-8000-000000000003",
  d: "a289d757-0000-4000-8000-000000000004",
  e: "e9b8233e-0000-4000-8000-000000000005",
  f: "f415da1b-0000-4000-8000-000000000006",
};
export const SESSIONS = S;

function r(id: string, session: string, turn: number, kind: string, patch: Partial<FeedbackRecord>): FeedbackRecord {
  return {
    id, session_id: session, turn_index: turn, turn_id: `${session.slice(0, 8)}-t${turn}`, video_id: null, source: "live", kind,
    score: null, video_position_ms: null, reply_excerpt: null, user_excerpt: null, comment_text: null,
    structured: kind === "missed" ? { kind: "missed_here" } : kind === "comment" ? { kind: "this_cinematic" } : { presentation: "overlay" },
    rater: session === S.e ? ROMED : ULRICH, created_at: "", ...patch,
  };
}

export const REAL_ROWS: FeedbackRecord[] = [
  r("50b0528d-66ac-467d-879e-48f34345d7dd", S.a, 2, "rating", { score: 5, video_id: "4be90e1a-b82e-494b-a98d-eddaaeeb4e20", reply_excerpt: "Parce qu'hier, on est rentrés avec quatre morts derrière nous…", created_at: "2026-12-10T20:34:09Z" }),
  r("e414c04f-06ef-47cb-9dc6-c60c9ba0e03b", S.a, 8, "rating", { score: 5, video_id: "0658bb60-552e-4740-92d8-3292a1639904", reply_excerpt: "Je ne peux pas te dire que c'était Peter qui est mort.", created_at: "2026-12-10T20:37:03Z" }),
  r("e29ee003-175b-4cfc-8fb9-7aa0b62efe93", S.b, 1, "missed", { comment_text: "De mettre une, 1 cinématique ici, de l'ambiance de de de ce raconte, enfin, le la la la nuit, la neige, euh, Donc, donc là, je pense qu'il y en une qui existe. Si ce n'est pas le cas, il faut en rajouter une. Enfin, il faudrait se dire, quand il s'agit de de raconter l'arrivée, il faut qu'il y ait des cinématiques ambiances un peu abstraites. Qui qui donnent un peu le le ton.", reply_excerpt: "Oui… devant le chalet, quand on est arrivés. La pluie s'était changée en neige, et les phares éclairaient la façade noire.", created_at: "2026-12-11T06:54:07Z" }),
  r("f311b345-f421-45e5-bb30-a1fee9588894", S.b, 3, "rating", { score: 0, video_id: "7519b936-6c67-42d3-90f1-0cec995bd18d", reply_excerpt: "Je ne comprends pas bien… tu veux dire comment Emma a su que c'était moi ?", created_at: "2026-12-11T06:54:50Z" }),
  r("dcb87123-bac9-4e32-8537-c2feecae1931", S.b, 3, "comment", { video_id: "7519b936-6c67-42d3-90f1-0cec995bd18d", comment_text: "Alors non, cette cinématique ici ne va pas du tout là. C'est bien plus tard. Il faut bien ce n'est pas parce qu'il y a Emma, là, faut rester avec la narration. Donc, ici, y a un problème, cette cinématique-là ne ne joue pas du tout.", reply_excerpt: "Je ne comprends pas bien… tu veux dire comment Emma a su que c'était moi ?", created_at: "2026-12-11T06:55:25Z" }),
  r("1470d324-37b5-4a1f-aa80-b12b52bfce76", S.b, 4, "missed", { comment_text: "Rajouter ici la une séquence avec le thermos. Donc, avec le ...donc là, me semble qu'il y en a une, avec quand il quand il voit la porte qui s'ouvre du de la de la voiture, la porte qui s'ouvre toute seule. Donc là, il y une cinématique qui pourrait jouer pas mal.", reply_excerpt: "Le thermos, je l'ai trouvé le lendemain, dans la vieille voiture derrière le chalet.", created_at: "2026-12-11T06:56:22Z" }),
  r("bec31cd5-04e3-42b1-8751-455b07e47b5b", S.b, 6, "rating", { score: 5, video_id: "0658bb60-552e-4740-92d8-3292a1639904", reply_excerpt: "J'ai dit que je ne savais pas combien… pas comme ça.", created_at: "2026-12-11T06:57:09Z" }),
  r("d619eee4-a817-470f-bdc5-6c1b20071dae", S.c, 1, "missed", { comment_text: "Alors là, faudrait quelques faire quelques vidéos d'ambiance dans l'hôtel avec des images qui remontent mincemment, qu'il faudrait des des ...donc, ça, ce n'est pas un problème, mais il faut produire des vidéos cinématiques de ce qui s'est passé dans l'hôtel.", reply_excerpt: "À l'hôtel, il y a deux jours, le parking était vide. Anne m'a demandé si j'étais sûr que l'endroit était abandonné.", created_at: "2026-12-11T07:42:59Z" }),
  r("bc8a0b0f-ded5-42d7-beee-3fc44cdaea78", S.c, 3, "missed", { comment_text: "Il faut illustrer avec des une vidéo de Peter. Enfin, il faut il faut il faut, mais là, il faut que ce soit vraiment précis, il faut visualiser.", reply_excerpt: "Peter était derrière la porte, vivant. Anne l'a reconnu tout de suite.", created_at: "2026-12-11T07:44:20Z" }),
  r("7c0080ea-bc1e-415a-ae8f-aff45ecda0f2", S.c, 4, "missed", { comment_text: "Alors là, il manque là clairement la la vidéo avec le personnage sous l'abri effondré, là, ça aurait dû être présenté. Là, ça manque.", reply_excerpt: "L'abri s'était effondré quand je suis revenu pour le détacher. Le toit était au sol, tordu.", created_at: "2026-12-11T07:45:09Z" }),
  r("a39ea304-1a0e-4f85-875a-32490454beb8", S.c, 5, "rating", { score: 4, video_id: "3d74519c-c651-4b2e-8222-5f59113f3840", reply_excerpt: "Je ne sais pas comment te répondre sans dire que j'ai honte.", created_at: "2026-12-11T07:45:33Z" }),
  r("f9aee020-0f4a-4f78-8a4a-85ab4a3645fd", S.c, 8, "missed", { comment_text: "La cinématique où on voit Max s'effondrer, il, elle existe, Pourquoi est-ce qu'elle n'est pas présentée Donc là, faut clairement cette vidéo-là, cette cinématique Max qui s'effondre et qui se prend la qui se prend la tête dans les bras, dans les mains.", reply_excerpt: "Je me suis… effondré. Pas seulement parce que Léo m'avait pris le fusil.", created_at: "2026-12-11T07:46:44Z" }),
  r("02a7aff0-37dd-477d-a398-66de864f2d79", S.c, 9, "missed", { comment_text: "Aussi, il manque une vidéo soit d'Emma avec le téléphone, soit voilà, je manque cette cette vidéo-là qui existe.", reply_excerpt: "Oui… c'était au chalet. Emma avait pris son téléphone, elle essayait encore d'appeler Mona.", created_at: "2026-12-11T07:47:37Z" }),
  r("4c742ee7-529d-4ecd-aa57-a94c6608a414", S.c, 11, "rating", { score: 5, video_id: "7519b936-6c67-42d3-90f1-0cec995bd18d", reply_excerpt: "Pas vraiment. Depuis notre retour, elle est dans la cuisine et moi ici…", created_at: "2026-12-11T07:48:01Z" }),
  r("79299b05-0aca-4f32-93ec-ed739e5fafd1", S.c, 13, "missed", { comment_text: "Bien là, il manque clairement la vidéo une vidéo de, il manque clairement une vidéo de, de cette de ce moment-là.", reply_excerpt: "Hier, devant le chalet, tout est arrivé trop vite. Agotha tenait une arme, Philippe parlait, et je cherchais Ava des yeux.", created_at: "2026-12-11T07:49:08Z" }),
  r("cede30b4-27f1-4a84-ade0-ec82aab9e4d4", S.d, 2, "missed", { comment_text: "Alors, en fait, le truc, c'est que là, ce serait bien qu'il puisse y avoir des cinématiques, mais comme il y un peu beaucoup de choses qui sont racontées en même temps, c'est compliqué de mettre cinématique.", reply_excerpt: "Oui… c'est allé trop vite. Agotha braquait Emma, alors j'ai levé mon fusil sur elle.", created_at: "2026-12-11T09:44:38Z" }),
  r("76ee91bc-4bc2-4091-8d87-c3215f0dba32", S.e, 13, "comment", { video_id: "97caab78-f01f-40a4-8a87-1c7925f332cb", comment_text: "Cele meme extrait pour la 2e fois.", reply_excerpt: "Je ne sais pas si le problème, c'est seulement ce qui va lui arriver.", created_at: "2026-12-11T09:45:22Z" }),
  r("b3890a00-0527-4f89-9c7a-11c959ff7ddd", S.e, 22, "comment", { video_id: "3d74519c-c651-4b2e-8222-5f59113f3840", comment_text: "La cinématique précédente, elle était beaucoup trop exagérée au niveau du jeu.", reply_excerpt: "Oui… mais pas tout en même temps. Pour Ava surtout, je devrais dire que je lui ai fait peur.", created_at: "2026-12-11T09:49:25Z" }),
  r("a7d842ef-1d4a-4b97-b063-e68b8e1f70a3", S.f, 1, "missed", { comment_text: "Là aussi, faudrait pas mal de d'autres vidéos que de des actions sont passées à l'hôtel d'une manière plutôt onirique et qui passe en boucle les moments importants.", reply_excerpt: "À l'hôtel, il n'y avait personne. Enfin… c'est ce qu'on croyait.", created_at: "2026-12-11T13:27:56Z" }),
];

export const REAL_VIDEOS: BoardVideo[] = [
  { id: "4be90e1a-b82e-494b-a98d-eddaaeeb4e20", title: "Max, Emma et Leo suspendus, tension", characters: ["max", "emma", "leo"] },
  { id: "0658bb60-552e-4740-92d8-3292a1639904", title: "Max regarde le mort", characters: ["max"] },
  { id: "bee04d25-9579-4159-93c2-a403ee03f05b", title: "Max perdu devant le mort", characters: ["max"] },
  { id: "7519b936-6c67-42d3-90f1-0cec995bd18d", title: "Emma regard feu avec Max", characters: ["max", "emma"] },
  { id: "607bae4e-060c-43b7-99af-ee3da127a5ca", title: "Max avec la voiture qui s'ouvre", characters: ["max"] },
  { id: "2ae41e43-0439-44ad-806e-32f6682d9c66", title: "Max s'effondre fin du film", characters: ["max"] },
  { id: "912ad425-89f5-4431-87b1-ba8d54188b6a", title: "Emma cherche reception avec brouillard", characters: ["emma"] },
  { id: "0b3e8cdc-e59e-4e5c-be8f-119a344e152f", title: "Emma cherche reception avec son smartphone", characters: ["emma"] },
  { id: "3d74519c-c651-4b2e-8222-5f59113f3840", title: "Max, Emma et Leo figés avec coup de feu", characters: ["max"] },
  { id: "97caab78-f01f-40a4-8a87-1c7925f332cb", title: "Max pense avec Emma", characters: ["max", "emma"] },
  { id: "cd887d15-5973-44b0-b69c-3e210ed3ab6e", title: "Max dehors la nuit dans la neige", characters: ["max"] },
  { id: "87bbe40e-2cb5-4f14-aa10-0a87a9edd8be", title: "Emma dans la neige", characters: ["emma"] },
  { id: "e2a63a96-9608-4661-9ff0-fc234efa8140", title: "Max avec son fusil", characters: ["max"] },
  { id: "36fcdea3-b2bf-43c4-8ecb-9806fa4c2456", title: "Biche arrive", characters: ["all"] },
];

export const REAL_SESSIONS = new Map<string, BoardSession>(Object.values(S).map((id) => [id, {
  title: `Appel ${id.slice(0, 8)}`,
  environment: id === S.e ? "sandbox-romed" : "sandbox-ulrich",
  startedAt: null,
  character: "max",
  startedBy: id === S.e ? ROMED : ULRICH,
}]));

export const REAL_PEOPLE = new Map([[ULRICH, "Ulrich"], [ROMED, "Romed"]]);
