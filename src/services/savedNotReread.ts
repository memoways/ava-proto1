/** The save was sent and accepted, only its confirmation is missing. Apart from `adminSettingsRow`, whose save functions throw it too. */
export class SavedNotReread extends Error {
  constructor(message = "Enregistrement envoyé, mais la relecture a échoué. Rechargez la page avant de continuer.") {
    super(message);
    this.name = "SavedNotReread";
  }
}
