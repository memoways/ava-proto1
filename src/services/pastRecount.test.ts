import { describe, expect, it } from "vitest";
import { pastRecountJournal, readPastRecount } from "./pastRecount";

// Replies of call 6e7526f7 (Max, sandbox-ulrich, 6 December 2026), shortened.
const HOTEL = "Oui… l’hôtel. On y est allés il y a deux jours, Anne et moi. Le parking était vide, vraiment vide, et je suis resté assis dans la voiture à regarder le bâtiment. Anne avait déjà sorti son pistolet. Alors j’ai pris le fusil, et on est entrés. La porte était ouverte.";
const SILENCE = "Après, il y a eu un silence qui n’en était pas un. La poêle était encore dans la main d’Anne, l’homme roux au sol, et l’autre ne bougeait plus. Je tenais le fusil, mais mes mains tremblaient tellement.";
const FEELING = "Ça ne ressemble plus à de la défense, dans ma tête. J’avais le fusil, j’étais censé empêcher que ça arrive… et après, c’est moi qui ai tiré. Je ne sais plus comment je tiens.";
const FEELING_ONLY = "Je ne sais pas comment le dire. Ça me ronge, maintenant, tous les soirs. Je n’arrive plus à fermer les yeux.";

describe("readPastRecount", () => {
  it("holds the cinematics while the reply recounts past facts", () => {
    for (const reply of [HOTEL, SILENCE]) {
      const reading = readPastRecount({ userText: "Raconte-moi ce qui s'est passé à l'hôtel", replyText: reply });
      expect(reading.holds).toBe(true);
    }
    expect(readPastRecount({ userText: "Et puis", replyText: SILENCE })).toMatchObject({ holds: true, reason: "reply_in_past" });
  });

  it("releases them when the player asks how the character feels now", () => {
    expect(readPastRecount({ userText: "Ouais, puis qu'est-ce que ça te fait", replyText: FEELING }))
      .toMatchObject({ holds: false, reason: "player_asks_feeling_now" });
    expect(readPastRecount({ userText: "Comment tu te sens aujourd'hui ?", replyText: HOTEL }).holds).toBe(false);
  });

  it("releases them when the reply says what the character feels now", () => {
    expect(readPastRecount({ userText: "Tu tiens le coup ?", replyText: FEELING_ONLY })).toMatchObject({ holds: false, reason: "reply_feeling_now" });
  });

  it("does not hold a greeting or a reply with no account", () => {
    expect(readPastRecount({ userText: "Bonjour Max, est-ce que tu m'entends", replyText: "Oui… je t’entends. C’est bien la cellule de soutien ?" }))
      .toMatchObject({ holds: false, reason: "no_account" });
    expect(readPastRecount({ userText: "", replyText: "" }).holds).toBe(false);
  });

  it("holds on a request to be told when the reply opens an account", () => {
    expect(readPastRecount({ userText: "Raconte", replyText: "On est arrivés devant la porte. Elle était ouverte et personne ne parlait." }).holds).toBe(true);
  });

  it("writes journal fields without any text", () => {
    expect(pastRecountJournal(readPastRecount({ userText: "Et puis", replyText: SILENCE })))
      .toEqual({ recountReason: "reply_in_past", recountPastSentences: expect.any(Number), recountFeelingSentences: expect.any(Number) });
  });
});
