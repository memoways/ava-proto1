/**
 * French catalogue of the player interface (multilingual plan, section 3.2,
 * lot M3a). French is the reference: it lives here, in code, never in the
 * `translations` table, which holds only the other languages.
 *
 * Keys are stable: a translation is attached to its key, and a change of the
 * French text marks the translation stale (`sourceHash`), never lost.
 *
 * Lot M3a only lists the texts; the screens still write them themselves.
 * `file` names the source file that shows the text today, and
 * `catalog.test.ts` checks it is still there word for word, so this list
 * cannot drift from the screens until lot M3b makes them read `uiText()`.
 * `{name}` marks a value inserted at display time.
 *
 * Not yet listed (lot M3b, once the welcome text and the player's role are
 * settled): briefing cards, conversation and end screens, questionnaire.
 */

export interface CatalogEntry {
  /** French text, as shown to the player. */
  fr: string;
  /** Screen, in the back-office's words. */
  screen: string;
  /** File that shows the text today (checked by `catalog.test.ts`). */
  file: string;
  /** Exact text to look for in `file` when the code builds the text (template). */
  match?: string;
  /** Hint for the translator. */
  note?: string;
}

const WELCOME = "src/components/prd4/WelcomeScreen.tsx";
const FILM = "src/components/prd4/FilmQuestionScreen.tsx";
const BRIEFING = "src/components/prd4/VolunteerBriefingScreen.tsx";
const CALLING = "src/components/prd4/CallingMaxScreen.tsx";
const GATE = "src/components/PublicAccessGate.tsx";
const NEWSLETTER = "src/services/newsletterSubscribe.ts";

export const UI_CATALOG = {
  "access.eyebrow": { fr: "Expérience privée", screen: "Porte d'accès", file: GATE },
  "access.title": { fr: "Où est Ava ?", screen: "Porte d'accès", file: GATE, note: "Titre du film." },
  "access.instructions": { fr: "Entrez le mot de passe communiqué par l’équipe pour commencer.", screen: "Porte d'accès", file: GATE },
  "access.password": { fr: "Mot de passe", screen: "Porte d'accès", file: GATE },
  "access.submit": { fr: "Entrer dans l’expérience", screen: "Porte d'accès", file: GATE },
  "access.checking": { fr: "Vérification…", screen: "Porte d'accès", file: GATE },
  "access.wrongPassword": { fr: "Mot de passe incorrect. Vérifiez le lien reçu et réessayez.", screen: "Porte d'accès", file: GATE },

  "welcome.title": { fr: "Où est Ava ?", screen: "Accueil", file: WELCOME, note: "Titre du film." },
  "welcome.tagline": { fr: "Après le film, les personnages peuvent encore te parler.", screen: "Accueil", file: WELCOME, note: "Tutoiement." },
  "welcome.intro": {
    fr: "Cette expérience te propose d'entrer dans le monde du film et d'appeler ses protagonistes.",
    screen: "Accueil",
    file: WELCOME,
  },
  "welcome.voiceConsent": {
    fr: "J’ai compris que ma voix sera transcrite pour faire fonctionner l’expérience et que la conversation sera conservée de manière pseudonyme pour les tests.",
    screen: "Accueil",
    file: WELCOME,
  },
  "welcome.analyticsConsent": {
    fr: "J’accepte les mesures techniques optionnelles pour améliorer la fluidité. Aucun replay, clic ou texte libre n’est enregistré par les outils analytics.",
    screen: "Accueil",
    file: WELCOME,
  },
  "welcome.consentOptional": { fr: "Le second choix est facultatif et modifiable.", screen: "Accueil", file: WELCOME },
  "welcome.privacyLink": { fr: "En savoir plus", screen: "Accueil", file: WELCOME },
  "welcome.start": { fr: "Commencer", screen: "Accueil", file: WELCOME },
  "welcome.preparing": { fr: "Préparation…", screen: "Accueil", file: WELCOME },
  "welcome.starting": { fr: "Démarrage…", screen: "Accueil", file: WELCOME },
  "welcome.verifying": { fr: "Vérification…", screen: "Accueil", file: WELCOME },
  "welcome.searchingCall": { fr: "Recherche d’un appel…", screen: "Accueil", file: WELCOME },
  "welcome.resume": { fr: "Reprendre l’appel", screen: "Accueil", file: WELCOME },
  "welcome.resumeSearching": { fr: "Recherche…", screen: "Accueil", file: WELCOME },

  "film.question": { fr: "As-tu vu le film Où est Ava ?", screen: "Question du film", file: FILM, note: "Lu par les lecteurs d'écran." },
  "film.seen": { fr: "J'ai vu le film", screen: "Question du film", file: FILM },
  "film.notSeen": { fr: "Je n'ai pas vu le film", screen: "Question du film", file: FILM },
  "film.imageAlt": { fr: "Les quatre personnages d’Où est Ava ? dans la grange", screen: "Question du film", file: FILM },

  "briefing.back": { fr: "Retour", screen: "Briefing", file: BRIEFING },
  "briefing.close": { fr: "Fermer", screen: "Briefing", file: BRIEFING },
  "briefing.continue": { fr: "Continuer", screen: "Briefing", file: BRIEFING },
  "briefing.understood": { fr: "J'ai compris", screen: "Briefing", file: BRIEFING },

  "calling.inProgress": { fr: "Appel en cours…", screen: "Appel", file: CALLING },
  "calling.pickingUp": { fr: "{name} décroche…", screen: "Appel", file: CALLING, match: "} décroche…", note: "{name} : prénom du personnage." },
  "calling.micHintDesktop": {
    fr: "Quand ce sera à toi de parler, clique sur le bouton micro (ou appuie sur la barre Espace). Clique à nouveau pour envoyer.",
    screen: "Appel",
    file: CALLING,
  },
  "calling.micHintTouch": { fr: "Quand ce sera à toi de parler, touche le bouton micro en bas de l’écran.", screen: "Appel", file: CALLING },

  "newsletter.consent": {
    fr: "Je souhaite recevoir les Nouvelles de Gamiways (dont AVA) par email. Un email de confirmation me sera envoyé ; je peux me désinscrire à tout moment.",
    screen: "Fin (questionnaire)",
    file: NEWSLETTER,
  },
} as const satisfies Record<string, CatalogEntry>;

export type UiTextKey = keyof typeof UI_CATALOG;

export const UI_TEXT_KEYS = Object.keys(UI_CATALOG) as UiTextKey[];

export function isUiTextKey(value: unknown): value is UiTextKey {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(UI_CATALOG, value);
}

/** The French reference of a key. */
export function frenchUiText(key: UiTextKey): string {
  return UI_CATALOG[key].fr;
}

/** `{name}`-style markers a translation must keep. */
export function placeholdersOf(text: string): string[] {
  return [...text.matchAll(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g)].map((match) => match[1]).sort();
}

export function fillPlaceholders(text: string, values: Record<string, string> = {}): string {
  return text.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (marker, name: string) => values[name] ?? marker);
}

/**
 * Short, stable fingerprint of a French source (cyrb53, 53 bits in hex). It
 * only tells that the source changed; `source_text` keeps the text itself.
 */
export function sourceHash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
