import { useLayoutEffect, useState } from "react";
import { Fold, LevelPicker, SettingLevels } from "@/components/adminV2/Levels";
import type { LevelView } from "@/components/adminV2/levelViews";
import { SettingCard, SettingRow } from "@/components/adminV2/SettingRow";
import { Stat } from "@/components/adminV2/Stat";
import { useAdminV2Root } from "@/components/adminV2/useAdminV2Root";
import "@/components/adminV2/admin-v2.css";

/** Every component of the new admin with invented values: reads nothing, saves nothing. */
export default function AdminCataloguePreview() {
  useAdminV2Root();
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  // Outside /admin the site forces the dark theme: the catalogue sets the same class itself.
  useLayoutEffect(() => {
    const { classList } = document.documentElement;
    classList.remove("dark", "light");
    classList.add(theme);
    return () => { classList.remove("light"); classList.add("dark"); };
  }, [theme]);

  const [view, setView] = useState<LevelView>("essentiel");
  const [on, setOn] = useState(true);
  const [pace, setPace] = useState(1);
  const [words, setWords] = useState("40");

  return (
    <main className="adm2-page">
      <h1>Catalogue du nouvel admin</h1>
      <p className="adm2-help">Composants seuls, valeurs inventées. Rien n'est lu ni enregistré.</p>
      <div className="adm2-bar">
        <LevelPicker value={view} onChange={setView} />
        <button type="button" className="adm2-button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "light" ? "Passer en sombre" : "Passer en clair"}</button>
        <button type="button" className="adm2-button adm2-button-main">Enregistrer</button>
        <button type="button" className="adm2-button" disabled>Indisponible</button>
      </div>

      <div className="adm2-stats">
        <Stat label="Parties aujourd'hui" value="18" detail="dont 3 en cours" />
        <Stat label="Réponse du personnage" value="1,24" unit="s" state={{ tone: "ok", text: "Normal" }} help="Temps entre la fin de la phrase du joueur et le premier son." />
        <Stat label="Dépense du jour" value="42,10" unit="$" state={{ tone: "watch", text: "80 % du budget" }} />
        <Stat label="Appels vidéo" value="2" unit="échecs" state={{ tone: "bad", text: "À regarder" }} />
        <Stat label="Qualité des réponses" value={null} detail="Aucune partie notée sur la période" />
      </div>

      <SettingLevels
        view={view}
        essential={(
          <div className="adm2-cards adm2-bar">
            <SettingCard title="Parole" help="Réglages d'exemple, communs aux quatre personnages.">
              <SettingRow label="Parler sans appuyer" help="Le joueur parle librement, sans bouton." changed={!on} production={on ? "Non" : undefined}>
                {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={on} onChange={(event) => setOn(event.target.checked)} />}
              </SettingRow>
              <SettingRow label="Vitesse de parole" help="1 = vitesse normale de la voix." changed={pace !== 1}>
                {(field) => (
                  <>
                    <input {...field} type="range" className="adm2-range" min={0.7} max={1.3} step={0.05} value={pace} onChange={(event) => setPace(Number(event.target.value))} />
                    <output className="adm2-range-value" htmlFor={field.id}>{pace.toFixed(2).replace(".", ",")}</output>
                  </>
                )}
              </SettingRow>
              <SettingRow label="Longueur d'une réponse" help="Nombre de mots visé." changed={words !== "40"}>
                {(field) => (
                  <>
                    <input {...field} type="number" className="adm2-input" min={10} max={80} value={words} onChange={(event) => setWords(event.target.value)} />
                    <span className="adm2-unit">mots</span>
                  </>
                )}
              </SettingRow>
            </SettingCard>
            <SettingCard title="Appel vidéo">
              <SettingRow label="Service" help="Service qui anime le visage." scope="shared">
                {(field) => <select {...field} className="adm2-input" defaultValue="a"><option value="a">Service A</option><option value="b">Service B</option></select>}
              </SettingRow>
              <SettingRow label="Arrêt d'urgence" help="Coupe la vidéo pour tous les joueurs." scope="production" immediate>
                {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" defaultChecked={false} />}
              </SettingRow>
              <SettingRow label="Voix du personnage" help="Identifiant chez le service." blocked="Choisissez d'abord un service qui a sa propre voix.">
                {(field) => <input {...field} className="adm2-input" placeholder="À remplir" />}
              </SettingRow>
              <SettingRow label="Dernière mesure" help="Lecture seule." group>
                {() => <span>Hier à 14:05</span>}
              </SettingRow>
            </SettingCard>
          </div>
        )}
        fine={{
          count: 2,
          changed: 1,
          content: (
            <SettingCard title="Consigne">
              <SettingRow label="Texte de la consigne" help="Une phrase par ligne." stacked changed>
                {(field) => <textarea {...field} className="adm2-input" rows={3} defaultValue="Réponds en deux phrases." />}
              </SettingRow>
              <SettingRow label="Afficher un repère dans cet onglet" help="Ne change rien pour les autres." scope="browser">
                {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" defaultChecked />}
              </SettingRow>
            </SettingCard>
          ),
        }}
        expert={{ count: 1, content: <SettingCard title="Expert"><SettingRow label="Délai maximal" help="En millisecondes.">{(field) => <input {...field} type="number" className="adm2-input" defaultValue={9000} />}</SettingRow></SettingCard> }}
      />
      <Fold title="Un repli seul" count={1}><p className="adm2-help">Contenu gardé même fermé.</p></Fold>
    </main>
  );
}
