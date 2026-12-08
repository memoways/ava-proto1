/**
 * French catalogue of the player interface (multilingual plan, section 3.2,
 * lots M3a and M3b). French is the reference: it lives here, in code, never in
 * the `translations` table, which holds only the other languages.
 *
 * Keys are stable: a translation is attached to its key, and a change of the
 * French text marks the translation stale (`sourceHash`), never lost.
 *
 * Since lot M3b the player screens read these texts through `uiText(key)`
 * (`uiText.tsx`). `file` names the file that calls the key; `catalog.test.ts`
 * checks it does, and `frenchScreens.test.tsx` checks the French render is the
 * one players saw before lot M3b, character for character (non-breaking
 * spaces `\u00A0` and typographic apostrophes included).
 * `{name}` marks a value inserted at display time.
 *
 * Out of the catalogue on purpose: what the characters say (lot M4), the
 * spoken questionnaire and the newsletter consent shown there (lot M8), videos (lot M6), the back-office (French).
 */

export interface CatalogEntry {
  /** French text, as shown to the player. */
  fr: string;
  /** Screen, in the back-office's words. */
  screen: string;
  /** File that calls the key (checked by `catalog.test.ts`). */
  file: string;
  /** Hint for the translator. */
  note?: string;
}

const NBSP = "\u00A0";

const GATE = "src/components/PublicAccessGate.tsx";
const INVITE = "src/components/ExternalTestAccessGate.tsx";
const INVITE_ERRORS = "src/services/externalTestInvitations.ts";
const WELCOME = "src/components/prd4/WelcomeScreen.tsx";
const FILM = "src/components/prd4/FilmQuestionScreen.tsx";
const BRIEFING = "src/components/prd4/VolunteerBriefingScreen.tsx";
const BRIEFING_CARDS = "src/services/volunteerBriefing.ts";
const CHARACTERS = "src/components/prd4/CharacterSelectScreen.tsx";
const CALLING = "src/components/prd4/CallingMaxScreen.tsx";
const CONVERSATION = "src/components/prd4/ConversationScreen.tsx";
const QUESTIONNAIRE = "src/components/prd4/QuestionnaireScreenPRD4.tsx";
const THANKS = "src/components/ThanksScreen.tsx";
const PRIVACY = "src/pages/Privacy.tsx";
const PAGE = "src/pages/IndexPRD4.tsx";
const MIC_ERRORS = "src/services/micStartError.ts";
const PLAYER = "src/components/GumletVideoPlayer.tsx";
const PLAYER_ERRORS = "src/services/locale/playerErrors.ts";

const ACCESS_SCREEN = "Porte d'accès";
const INVITE_SCREEN = "Porte d'accès invitée";
const CONVERSATION_SCREEN = "Conversation";
const QUESTIONNAIRE_SCREEN = "Questionnaire écrit";
const PRIVACY_SCREEN = "Confidentialité";
const NAME = "{name} : prénom du personnage.";
const NOTICE_SCREEN = "Messages et alertes";
const VIDEO_SCREEN = "Lecteur vidéo";

export const UI_CATALOG = {
  "access.loading": { fr: "Chargement", screen: ACCESS_SCREEN, file: GATE, note: "Lu par les lecteurs d'écran pendant le chargement." },
  "access.eyebrow": { fr: "Expérience privée", screen: ACCESS_SCREEN, file: GATE },
  "access.title": { fr: "Où est Ava ?", screen: ACCESS_SCREEN, file: GATE, note: "Titre du film." },
  "access.instructions": { fr: "Entrez le mot de passe communiqué par l’équipe pour commencer.", screen: ACCESS_SCREEN, file: GATE },
  "access.password": { fr: "Mot de passe", screen: ACCESS_SCREEN, file: GATE },
  "access.submit": { fr: "Entrer dans l’expérience", screen: ACCESS_SCREEN, file: GATE },
  "access.checking": { fr: "Vérification…", screen: ACCESS_SCREEN, file: GATE },
  "access.wrongPassword": { fr: "Mot de passe incorrect. Vérifiez le lien reçu et réessayez.", screen: ACCESS_SCREEN, file: GATE },

  "invite.loading": { fr: "Chargement", screen: INVITE_SCREEN, file: INVITE, note: "Lu par les lecteurs d'écran pendant le chargement." },
  "invite.eyebrow": { fr: "Session de test privée", screen: INVITE_SCREEN, file: INVITE },
  "invite.title": { fr: "Où est Ava ?", screen: INVITE_SCREEN, file: INVITE, note: "Titre du film." },
  "invite.instructions": { fr: "Entrez le mot de passe unique transmis avec cette invitation.", screen: INVITE_SCREEN, file: INVITE },
  "invite.codeLabel": { fr: "Mot de passe unique", screen: INVITE_SCREEN, file: INVITE },
  "invite.submit": { fr: "Entrer dans l’expérience", screen: INVITE_SCREEN, file: INVITE },
  "invite.checking": { fr: "Vérification…", screen: INVITE_SCREEN, file: INVITE },
  "invite.wrongCode": { fr: "Mot de passe incorrect ou invitation indisponible.", screen: INVITE_SCREEN, file: INVITE },
  "invite.unavailable": { fr: "L’accès de test est momentanément indisponible.", screen: INVITE_SCREEN, file: INVITE },
  "invite.tooManyTriesOne": { fr: "Trop d’essais depuis ce navigateur. Patientez 1 minute, puis entrez le mot de passe une seule fois.", screen: INVITE_SCREEN, file: INVITE_ERRORS },
  "invite.tooManyTriesMany": {
    fr: "Trop d’essais depuis ce navigateur. Patientez {minutes} minutes, puis entrez le mot de passe une seule fois.",
    screen: INVITE_SCREEN,
    file: INVITE_ERRORS,
    note: "{minutes} : nombre de minutes, 2 ou plus.",
  },
  "invite.cannotVerify": { fr: "Impossible de vérifier l’invitation. Réessayez dans quelques instants.", screen: INVITE_SCREEN, file: INVITE_ERRORS },
  "invite.adminTitle": { fr: "Invitation pour un testeur externe", screen: INVITE_SCREEN, file: INVITE, note: "Vu seulement par un membre de l'équipe connecté." },
  "invite.adminNotice": {
    fr: "Vous êtes connecté avec un compte administrateur. Utilisez « Tester moi-même » dans le back-office, ou ouvrez cette invitation dans une fenêtre privée pour ne pas consommer le mot de passe à la place du testeur.",
    screen: INVITE_SCREEN,
    file: INVITE,
    note: "« Tester moi-même » : bouton du back-office, qui reste en français.",
  },
  "invite.adminLink": { fr: "Ouvrir le back-office", screen: INVITE_SCREEN, file: INVITE },

  "welcome.languageLabel": { fr: "Langue", screen: "Accueil", file: WELCOME, note: "Nom du groupe de boutons de langue, lu par les lecteurs d'écran." },
  "welcome.title": { fr: `Où est Ava${NBSP}?`, screen: "Accueil", file: WELCOME, note: "Titre du film." },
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

  "briefing.roleTitle": { fr: "Tu es bénévole.", screen: "Briefing", file: BRIEFING_CARDS, note: "Carte 1. Rôle du joueur : ne pas réécrire, traduire tel quel." },
  "briefing.roleText1": { fr: "Tu fais partie d'un dispositif de soutien aux personnes qui viennent de vivre un événement traumatique.", screen: "Briefing", file: BRIEFING_CARDS },
  "briefing.roleText2": { fr: "Les services officiels sont débordés. Ce dispositif ajoute simplement une présence humaine.", screen: "Briefing", file: BRIEFING_CARDS },
  "briefing.postureTitle": { fr: "Ton rôle : être là.", screen: "Briefing", file: BRIEFING_CARDS, note: "Carte 2." },
  "briefing.postureText1": { fr: "Écouter, soutenir, chercher à comprendre.", screen: "Briefing", file: BRIEFING_CARDS },
  "briefing.postureText2": {
    fr: "Tu n'es ni psychologue ni professionnel·le de santé. Tu n'as pas de solution à apporter, et personne n'attend ça de toi.",
    screen: "Briefing",
    file: BRIEFING_CARDS,
  },
  "briefing.postureText3": {
    fr: "Mais on t'attend : la famille sait que la cellule de soutien va appeler. Elle est bloquée et compte sur cet appel. C'est nouveau pour tout le monde ; au début, reste dans ton rôle de bénévole.",
    screen: "Briefing",
    file: BRIEFING_CARDS,
    note: "« Cellule de soutien » : nom du dispositif, le même dans toute la traduction.",
  },
  "briefing.knowledgeTitle": { fr: "Ce que tu sais déjà.", screen: "Briefing", file: BRIEFING_CARDS, note: "Carte 3." },
  "briefing.knowledgeText1": { fr: "Tu as lu le compte rendu des événements transmis aux autorités. Tu connais donc certains faits.", screen: "Briefing", file: BRIEFING_CARDS },
  "briefing.knowledgeText2": { fr: "Mais tu ne connais personne personnellement. Tu pourras te présenter comme tu veux, ou pas, pendant l'appel.", screen: "Briefing", file: BRIEFING_CARDS },
  "briefing.step": { fr: "Étape {current} sur {total}", screen: "Briefing", file: BRIEFING, note: "Lu par les lecteurs d'écran." },
  "briefing.back": { fr: "Retour", screen: "Briefing", file: BRIEFING },
  "briefing.close": { fr: "Fermer", screen: "Briefing", file: BRIEFING },
  "briefing.continue": { fr: "Continuer", screen: "Briefing", file: BRIEFING },
  "briefing.understood": { fr: "J'ai compris", screen: "Briefing", file: BRIEFING },

  "characters.prompt": { fr: "Ils ont besoin de ton soutien. Approche-les avec douceur.", screen: "Choix du personnage", file: CHARACTERS },
  "characters.question": { fr: `A qui veux-tu parler${NBSP}?`, screen: "Choix du personnage", file: CHARACTERS },
  "characters.call": { fr: "Appeler {name}", screen: "Choix du personnage", file: CHARACTERS, note: NAME },
  "characters.available": { fr: "Disponible", screen: "Choix du personnage", file: CHARACTERS },
  "characters.unavailableName": { fr: "{name} indisponible", screen: "Choix du personnage", file: CHARACTERS, note: NAME },
  "characters.soon": { fr: "Bientôt", screen: "Choix du personnage", file: CHARACTERS },
  "characters.portraitOf": { fr: "Portrait de {name}", screen: "Choix du personnage", file: CHARACTERS, note: "Max et Léo. " + NAME },
  "characters.portraitOfVowel": { fr: "Portrait d’{name}", screen: "Choix du personnage", file: CHARACTERS, note: "Emma et Ava (élision française). " + NAME },
  "characters.endExperience": { fr: "Terminer et répondre au questionnaire", screen: "Choix du personnage", file: CHARACTERS },
  "characters.reviewIntro": { fr: "Revoir la vidéo d’introduction", screen: "Choix du personnage", file: CHARACTERS },
  "characters.unavailableTitle": { fr: "Personnage indisponible", screen: "Choix du personnage", file: CHARACTERS },
  "characters.unavailableText": { fr: "Ce personnage n'est pas encore disponible dans cette version du prototype.", screen: "Choix du personnage", file: CHARACTERS },
  "characters.unavailableMax": { fr: "Pour l'instant, tu peux appeler Max.", screen: "Choix du personnage", file: CHARACTERS, note: "Quand Emma est désactivée." },
  "characters.unavailableMaxEmma": { fr: "Pour l'instant, tu peux appeler Max ou Emma.", screen: "Choix du personnage", file: CHARACTERS },

  "calling.hangUp": { fr: "Terminer l’appel", screen: "Appel", file: CALLING },
  "calling.inProgress": { fr: "Appel en cours…", screen: "Appel", file: CALLING },
  "calling.pickingUp": { fr: "{name} décroche…", screen: "Appel", file: CALLING, note: NAME },
  "calling.micHintDesktop": {
    fr: `Quand ce sera à toi de parler, clique sur le bouton micro (ou appuie sur la barre${NBSP}Espace). Clique à nouveau pour envoyer.`,
    screen: "Appel",
    file: CALLING,
  },
  "calling.micHintTouch": { fr: "Quand ce sera à toi de parler, touche le bouton micro en bas de l’écran.", screen: "Appel", file: CALLING },

  "conversation.callCharacter": { fr: "Appeler {name}", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Raccourci vers un autre personnage. " + NAME },
  "conversation.shortcut": { fr: "Raccourci", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.videoComing": { fr: "Une vidéo arrive", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.ignore": { fr: "Ignorer", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Passer la vidéo annoncée." },
  "conversation.wait": { fr: "Un instant…", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.tapToTalk": { fr: "Touche pour parler", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Écran tactile." },
  "conversation.clickToTalk": { fr: "Clique pour parler", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.micStarting": { fr: "Micro en cours d'ouverture…", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.recordingTap": { fr: "Enregistrement — touche pour envoyer", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Écran tactile." },
  "conversation.recordingClick": { fr: "Enregistrement — clique pour envoyer", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.finalizing": { fr: "Finalisation de tout ce qui a été dit…", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.thinking": { fr: "{name} réfléchit…", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: NAME },
  "conversation.answering": { fr: "{name} répond…", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: NAME },
  "conversation.handsFreeHint": { fr: "Active le micro, puis parle librement", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.listening": { fr: "À l'écoute…", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.hearing": { fr: "Je t'écoute…", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Le joueur parle." },
  "conversation.answeringHeld": { fr: "{name} répond", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Une vidéo arrive : pas d'interruption. " + NAME },
  "conversation.answeringInterruptible": { fr: "{name} répond — tu peux l'interrompre", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: NAME },
  "conversation.micOff": { fr: "Couper le micro", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.micOn": { fr: "Activer le micro", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.micOpen": { fr: "Micro ouvert", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.stopRecording": { fr: "Arrêter l'enregistrement", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.startRecording": { fr: "Démarrer l'enregistrement", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.stop": { fr: "Arrêter", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.start": { fr: "Démarrer", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.statusSpeaking": { fr: "parle…", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Sous le prénom du personnage (téléphone)." },
  "conversation.statusThinking": { fr: "réfléchit…", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Sous le prénom du personnage (téléphone)." },
  "conversation.statusListening": { fr: "écoute…", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Sous le prénom du personnage (téléphone)." },
  "conversation.statusOnline": { fr: "en ligne", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Sous le prénom du personnage." },
  "conversation.hangUp": { fr: "Terminer l'appel", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.timeLeft": { fr: "Temps restant", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "Lu par les lecteurs d'écran." },
  "conversation.portrait": { fr: "Portrait d’{name}", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: NAME },
  "conversation.playerQuote": { fr: "« {text} »", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "{text} : ce que le joueur vient de dire. Guillemets de la langue." },
  "conversation.liveVideo": { fr: "Flux vidéo en direct de {name}", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: NAME },
  "conversation.videoConnecting": { fr: "Connexion vidéo…", screen: CONVERSATION_SCREEN, file: CONVERSATION },
  "conversation.voiceMode": { fr: "Mode voix", screen: CONVERSATION_SCREEN, file: CONVERSATION, note: "La vidéo du personnage est coupée, la voix continue." },

  "questionnaire.eyebrow": { fr: "Feedback", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.title": { fr: "Ton retour sur l'expérience", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.length": { fr: "10 questions courtes — 2 min.", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q1": { fr: "1. Avais-tu vu le film avant l'expérience ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.yes": { fr: "Oui", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.no": { fr: "Non", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q2": { fr: "2. Le rappel / teaser t'a-t-il aidé à entrer dans l'histoire ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q3": { fr: "3. As-tu compris quel rôle tu devais inventer ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q4": { fr: "4. Le résumé de ton personnage était-il juste ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q5": { fr: "5. Le push-to-talk était-il clair à utiliser ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q6": { fr: "6. As-tu eu l'impression que Max tenait compte de ton rôle ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q7": { fr: "7. Max t'a-t-il semblé crédible comme personnage ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q8": { fr: "8. As-tu eu envie d'appeler Emma, Ava ou Léo ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q8b": { fr: "Qui aurais-tu voulu appeler ensuite ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.maxAgain": { fr: "Max encore", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.nobody": { fr: "Aucun", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q9": { fr: "9. Comment as-tu ressenti la durée de l'expérience ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.tooShort": { fr: "Trop court", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.justRight": { fr: "Juste", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.tooLong": { fr: "Trop long", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.q10": { fr: "10. Qu'est-ce qui t'a le plus marqué ou sorti de l'expérience ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.freePlaceholder": { fr: "Quelques mots libres…", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.emailQuestion": { fr: "Souhaites-tu laisser ton email ?", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.emailHint": {
    fr: "Laisse ton email si tu veux être tenu·e au courant du projet ou si tu acceptes d'être contacté·e pour un feedback plus détaillé.",
    screen: QUESTIONNAIRE_SCREEN,
    file: QUESTIONNAIRE,
  },
  "questionnaire.emailPlaceholder": { fr: "ton@email.com", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.contactConsent": { fr: "J'accepte d'être contacté·e pour un feedback plus détaillé.", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.sending": { fr: "Envoi…", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.send": { fr: "Envoyer mon feedback", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },
  "questionnaire.skip": { fr: "Passer", screen: QUESTIONNAIRE_SCREEN, file: QUESTIONNAIRE },

  "newsletter.consent": {
    fr: "Je souhaite recevoir les Nouvelles de Gamiways (dont AVA) par email. Un email de confirmation me sera envoyé ; je peux me désinscrire à tout moment.",
    screen: QUESTIONNAIRE_SCREEN,
    file: QUESTIONNAIRE,
    note: "« Nouvelles de Gamiways » : nom de la lettre d'information.",
  },

  "thanks.eyebrow": { fr: "Merci", screen: "Fin", file: THANKS },
  "thanks.title": { fr: "Votre avis a été enregistré", screen: "Fin", file: THANKS },
  "thanks.text": {
    fr: "Merci d'avoir participé à ce prototype. Vos retours nous sont précieux pour construire la suite de l'expérience \"Où est Ava ?\".",
    screen: "Fin",
    file: THANKS,
  },
  "thanks.newsletterHint": {
    fr: "Pour recevoir les Nouvelles de Gamiways, confirme ton inscription dans l'email que tu vas recevoir de Memoways.",
    screen: "Fin",
    file: THANKS,
  },
  "thanks.restart": { fr: "Recommencer l'expérience", screen: "Fin", file: THANKS },

  "privacy.eyebrow": { fr: "AVA Proto 1 — tests internes", screen: PRIVACY_SCREEN, file: PRIVACY },
  "privacy.title": { fr: "Confidentialité et données", screen: PRIVACY_SCREEN, file: PRIVACY },
  "privacy.version": { fr: "Version du 30 novembre 2026", screen: PRIVACY_SCREEN, file: PRIVACY },
  "privacy.necessaryTitle": { fr: "Ce qui est nécessaire à l’expérience", screen: PRIVACY_SCREEN, file: PRIVACY },
  "privacy.necessaryMicrophone": {
    fr: "Le microphone est utilisé uniquement lorsque tu déclenches un enregistrement. Pendant le questionnaire de fin, le micro que tu actives reste ouvert sur les questions, jusqu’à la synthèse ; tu peux le couper à tout moment. L’audio est transmis au fournisseur de transcription sélectionné par l’équipe. La transcription sert ensuite à générer la réponse du personnage via les services narratifs, puis cette réponse est transformée en voix.",
    screen: PRIVACY_SCREEN,
    file: PRIVACY,
  },
  "privacy.necessaryStorage": {
    fr: "La conversation, le rôle choisi, le questionnaire et les mesures techniques sont enregistrés dans Supabase sous un identifiant pseudonyme. Ils servent à analyser la qualité du prototype et ne doivent pas contenir d’informations que tu ne souhaites pas partager.",
    screen: PRIVACY_SCREEN,
    file: PRIVACY,
  },
  "privacy.analyticsTitleInternal": { fr: "Mesures techniques des tests internes", screen: PRIVACY_SCREEN, file: PRIVACY, note: "Pendant les tests internes." },
  "privacy.analyticsTitleOptional": { fr: "Mesures optionnelles", screen: PRIVACY_SCREEN, file: PRIVACY, note: "Quand le choix est proposé au joueur." },
  "privacy.analyticsTextInternal": {
    fr: "Pendant les tests internes, PostHog Cloud EU et Grain reçoivent les événements techniques structurés nécessaires à la mesure de la fluidité : étapes du parcours, durées, erreurs et état de persistance. L’autocapture, les cartes de chaleur et les enregistrements de session sont désactivés. Les transcriptions et réponses libres ne sont pas envoyées à ces outils.",
    screen: PRIVACY_SCREEN,
    file: PRIVACY,
    note: "Pendant les tests internes.",
  },
  "privacy.analyticsTextOptional": {
    fr: "Avec ton accord, PostHog Cloud EU et Grain reçoivent uniquement des événements techniques structurés : étapes du parcours, durées, erreurs et état de persistance. L’autocapture, les cartes de chaleur et les enregistrements de session sont désactivés. Les transcriptions et réponses libres ne sont pas envoyées à ces outils.",
    screen: PRIVACY_SCREEN,
    file: PRIVACY,
    note: "Quand le choix est proposé au joueur.",
  },
  "privacy.allowAnalytics": { fr: "Autoriser les mesures", screen: PRIVACY_SCREEN, file: PRIVACY },
  "privacy.refuseAnalytics": { fr: "Refuser les mesures", screen: PRIVACY_SCREEN, file: PRIVACY },
  "privacy.newsletterTitle": { fr: "Nouvelles de Gamiways (facultatif)", screen: PRIVACY_SCREEN, file: PRIVACY },
  "privacy.newsletterText": {
    fr: "Si tu laisses ton email et coches la case correspondante, Memoways t’envoie un email de confirmation. Tu ne reçois les Nouvelles de Gamiways (AVA et nos autres expériences conversationnelles) qu’après avoir confirmé. Memoways gère cette liste et l’envoi avec Plunk. Chaque email contient un lien pour te désinscrire. Cette inscription est indépendante de tes réponses au questionnaire.",
    screen: PRIVACY_SCREEN,
    file: PRIVACY,
  },
  "privacy.rightsTitle": { fr: "Durée et droits", screen: PRIVACY_SCREEN, file: PRIVACY },
  "privacy.rightsText": {
    fr: "Les données des campagnes de test ont une durée de conservation cible de 30 jours. La purge automatique et la procédure de suppression doivent être activées avant l’ouverture à des testeurs externes. Tu peux demander l’accès ou la suppression de ta session auprès du responsable qui t’a transmis l’invitation au test.",
    screen: PRIVACY_SCREEN,
    file: PRIVACY,
  },
  "privacy.footerInternal": {
    fr: "Ces mesures techniques sont actives pendant la campagne interne. Le panneau de choix sera réactivé pour l’expérience finale. Le traitement vocal et la conservation de la session restent nécessaires au protocole de test.",
    screen: PRIVACY_SCREEN,
    file: PRIVACY,
    note: "Pendant les tests internes.",
  },
  "privacy.footerOptional": {
    fr: "Aucun choix analytics n’empêche d’utiliser l’expérience. Le traitement vocal et la conservation de la session restent nécessaires au protocole de test.",
    screen: PRIVACY_SCREEN,
    file: PRIVACY,
    note: "Quand le choix est proposé au joueur.",
  },
  "privacy.back": { fr: "Retour à l’expérience", screen: PRIVACY_SCREEN, file: PRIVACY },

  "notice.connectionTitle": { fr: "Connexion temporairement indisponible", screen: NOTICE_SCREEN, file: PAGE },
  "notice.connectionText": { fr: "Réessaie la vérification avant de commencer l'expérience.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.voiceUnavailableTitle": { fr: "Voix temporairement indisponible", screen: NOTICE_SCREEN, file: PAGE },
  "notice.voiceUnavailableText": { fr: "La réponse du personnage reste affichée. Tu peux continuer la conversation.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.resumeUnavailableTitle": { fr: "Reprise indisponible", screen: NOTICE_SCREEN, file: PAGE },
  "notice.resumeCheckText": { fr: "Recharge l’appel pour vérifier son état.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.resumeExpiredTitle": { fr: "Le délai de reprise est expiré", screen: NOTICE_SCREEN, file: PAGE },
  "notice.sessionChangedTitle": { fr: "La session a changé", screen: NOTICE_SCREEN, file: PAGE },
  "notice.reloadPageText": { fr: "Recharge la page pour vérifier son état.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.closeNotSavedTitle": { fr: "Fermeture non sauvegardée", screen: NOTICE_SCREEN, file: PAGE },
  "notice.retryResumeText": { fr: "Réessaie la reprise quand le réseau revient.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.callTimeUnknownText": { fr: "Le temps de cet appel ne peut pas être vérifié.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.characterUnavailableTitle": { fr: "Personnage indisponible", screen: NOTICE_SCREEN, file: PAGE },
  "notice.resumeSheetText": { fr: "Sa fiche ou son attribution n’est pas complète. La reprise a été arrêtée pour protéger son identité.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.callBusyTitle": { fr: "Appel temporairement indisponible", screen: NOTICE_SCREEN, file: PAGE },
  "notice.sessionNotOpenedText": { fr: "La session n’a pas pu être ouverte. Réessaie dans un instant.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.noDialogueText": { fr: "Sa fiche ou son attribution n’est pas complète. Aucun dialogue ne sera généré.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.callNotOpenedTitle": { fr: "Appel non ouvert", screen: NOTICE_SCREEN, file: PAGE },
  "notice.saveUnavailableText": { fr: "La sauvegarde est indisponible. Réessaie quand le réseau revient.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.turnTooLongTitle": { fr: "Le tour a pris trop de temps", screen: NOTICE_SCREEN, file: PAGE },
  "notice.speakAgainText": { fr: "Tu peux reparler.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.voiceTooLongTitle": { fr: "La voix prend trop de temps", screen: NOTICE_SCREEN, file: PAGE },
  "notice.replyStaysText": { fr: "La réponse du personnage reste affichée. Tu peux continuer.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.traceNotSavedTitle": { fr: "Trace diagnostique non enregistrée", screen: NOTICE_SCREEN, file: PAGE },
  "notice.conversationErrorTitle": { fr: "Erreur dans la conversation", screen: NOTICE_SCREEN, file: PAGE },
  "notice.replyNotSentText": { fr: "La réponse du personnage n’a pas été diffusée. Tu peux rejouer le tour après avoir vérifié la base.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.retry": { fr: "Réessaie.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.micRetrySubtitle": { fr: "Micro indisponible — réessaie.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.micReactivateTitle": { fr: "Micro à réactiver", screen: NOTICE_SCREEN, file: PAGE },
  "notice.micCutText": { fr: "La reconnaissance a coupé. Réactive le micro pour reprendre.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.micReconnecting": { fr: "Reconnexion du micro…", screen: NOTICE_SCREEN, file: PAGE },
  "notice.sessionChangedReload": { fr: "La session a changé. Recharge la page pour vérifier son état.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.closeNotSavedRetry": { fr: "La fermeture n’est pas sauvegardée. Réessaie quand le réseau revient.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.localSaveUnavailable": { fr: "La sauvegarde locale est indisponible. Garde cette page ouverte et réessaie.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.savingClose": { fr: "Sauvegarde de la fermeture…", screen: NOTICE_SCREEN, file: PAGE },
  "notice.retryClose": { fr: "Réessayer la fermeture", screen: NOTICE_SCREEN, file: PAGE },
  "notice.characterNotInExperience": { fr: "Ce personnage est indisponible pour cette expérience.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.voiceTitle": { fr: "Voix indisponible", screen: NOTICE_SCREEN, file: PAGE },
  "notice.callOpenText": { fr: "L’appel est ouvert. Tu peux réactiver le micro.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.openSaveCheckTitle": { fr: "Appel ouvert, sauvegarde à vérifier", screen: NOTICE_SCREEN, file: PAGE },
  "notice.reloadBeforeText": { fr: "Recharge la page avant de poursuivre.", screen: NOTICE_SCREEN, file: PAGE },
  "notice.callUnavailableTitle": { fr: "Appel indisponible", screen: NOTICE_SCREEN, file: PAGE },
  "notice.retrySoon": { fr: "Réessaie dans un instant.", screen: NOTICE_SCREEN, file: PLAYER_ERRORS },

  "mic.unsupportedTitle": { fr: "Micro inaccessible dans ce navigateur", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.unsupportedText": { fr: "Ouvre la page dans Safari (ou Chrome sur ordinateur), puis réessaie.", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.refusedTitle": { fr: "Micro refusé", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.refusedText": { fr: "Autorise le micro pour ce site dans les réglages du navigateur, recharge la page, puis réessaie.", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.noDeviceTitle": { fr: "Aucun micro trouvé", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.noDeviceText": { fr: "Branche ou active un micro, puis réessaie.", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.busyTitle": { fr: "Micro occupé", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.busyText": { fr: "Une autre app ou un autre onglet utilise le micro : ferme-le, puis réessaie.", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.unknownTitle": { fr: "Micro indisponible", screen: NOTICE_SCREEN, file: MIC_ERRORS },
  "mic.unknownText": { fr: "Réessaie dans un instant.", screen: NOTICE_SCREEN, file: MIC_ERRORS },

  "error.versionUnavailable": { fr: "Version de l’expérience indisponible. Recharge la page.", screen: NOTICE_SCREEN, file: PLAYER_ERRORS },
  "error.callIdentityMissing": { fr: "Identité d’appel absente. Recharge la page.", screen: NOTICE_SCREEN, file: PLAYER_ERRORS },
  "error.offerChanged": { fr: "Cette offre a changé dans une autre fenêtre ou la session est terminée. Recharge l’appel.", screen: NOTICE_SCREEN, file: PLAYER_ERRORS },
  "error.resumeDeadline": { fr: "Le délai technique de reprise est expiré.", screen: NOTICE_SCREEN, file: PLAYER_ERRORS },

  "video.rotate": { fr: "Tournez le téléphone en mode horizontal", screen: VIDEO_SCREEN, file: PLAYER },
  "video.fullscreen": { fr: "Plein écran ⤢", screen: VIDEO_SCREEN, file: PLAYER },
  "video.skip": { fr: "Passer →", screen: VIDEO_SCREEN, file: PLAYER },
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
