import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { GOOD_HABITS, ISOLATED_SETTINGS, SHARED_DATA } from "@/components/admin/help/guideTexts";
import { Fold } from "@/components/adminV2/Levels";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { LEGACY_GROUP, MOVED_ADMIN_PATHS, resolveAdminPath, TAB_GROUPS } from "@/services/adminNavigation";
import { adminV2TabPath, OWN_ADMIN_V2_TABS } from "@/services/adminV2Menu";
import { canSwitchEnvironments, ENVIRONMENTS } from "@/services/environmentContext";
import { plainText } from "../search";
import { tabPlace } from "./places";

/** Habits that named the old menu, by their name. */
const NEW_NAMES: Readonly<Record<string, string>> = {
  "Ne clique pas sur « Sync Notion » ou « Rebuild RAG »": "Ne lance pas « Tout mettre à jour » ou « Reconstruire les souvenirs » (Synchro Notion)",
};
const NEW_WORDING: Readonly<Record<string, string>> = {
  "Regarde l'environnement actif": " avant chaque modification. Le haut de la page te le rappelle.",
  "Synchronise les vidéos": ` depuis la page ${tabPlace("video-triggers")} uniquement si les vidéos Notion sont prêtes à être en ligne.`,
};

/** The current guide says that voices and avatars are isolated: only the services and their settings are. */
const NEW_ISOLATED: Readonly<Record<string, string>> = {
  "Voix TTS (ElevenLabs, Gradium) et paramètres de voix": "Choix du service de voix (ElevenLabs, Gradium) et ses réglages",
  "Configuration de l'avatar streaming": "Choix du service d’avatar vidéo et ses réglages",
};

/** sync-notion writes the sheets in the environment it is started from, only the memories are common. */
const NEW_SHARED: Readonly<Record<string, string>> = {
  "Fiches Notion": " (personnages, règles, récit) : les pages écrites dans Notion sont les mêmes pour tous. Leur synchronisation, elle, ne met à jour les fiches que dans l’environnement actif.",
};

/** « 📊 Données » → « Données ». */
const withoutSign = (label: string) => label.replace(/^[^\p{L}]+/u, "");
const movedFrom = (tab: string) => Object.keys(MOVED_ADMIN_PATHS).filter((path) => resolveAdminPath(MOVED_ADMIN_PATHS[path])?.tab === tab);

/** Every tab of the current admin and where it opens now, read from the two menus. */
const OLD_TABS = [...TAB_GROUPS, LEGACY_GROUP].flatMap((group) => group.tabs.map((tab) => {
  const menu = withoutSign(group.label);
  const place = tabPlace(tab.id);
  const moved = movedFrom(tab.id);
  const names = plainText([menu, tab.label, place].join(" "));
  return { id: tab.id, menu, name: tab.label, moved, names, words: `${names} ${plainText(moved.join(" "))}` };
}));

const PlaceLink = ({ tab }: { tab: string }) => <Link className="adm2-link adm2-goto" to={adminV2TabPath(tab)}>{tabPlace(tab)}</Link>;

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <section className="adm2-card adm2-prose" aria-label={title}><h2>{title}</h2>{children}</section>;
}

/** « Mode d’emploi » of the new admin: same texts as the current panel, with the names of the new menu. */
export default function GuidePage() {
  const { profile, environmentId } = useAdminEnvironment();
  const environment = ENVIRONMENTS.find(({ id }) => id === environmentId)?.label ?? environmentId;
  return (
    <div className="adm2-stack" data-testid="guide-page">
      <div className="adm2-line">
        <p className="adm2-help">
          Compte connecté : <strong>{profile.display_name}</strong> · Environnement actif : <strong>{environmentId === "prod" ? "Production" : `Sandbox — ${environment}`}</strong>
        </p>
        <div className="adm2-actions">
          <Link className="adm2-button" to={adminV2TabPath("test-invitations")}>Inviter un testeur</Link>
          <a className="adm2-button adm2-button-main" href={`/?env=${encodeURIComponent(environmentId)}`} target="_blank" rel="noreferrer">
            Tester moi-même<span className="adm2-only-read"> (nouvel onglet)</span>
          </a>
        </div>
      </div>

      <Block title="En deux mots">
        <p>
          Une sandbox, c’est un espace à toi pour tester des réglages sans toucher à l’expérience publique. Ce que tu changes ici (modèle LLM, service de voix, STT, etc.) reste dans ta sandbox. Les pages Notion, les vidéos, le RAG, les identifiants des personnages, les traductions et les coûts sont communs à tout le monde.
        </p>
      </Block>

      <Fold title="Où est passé…" note={`les ${OLD_TABS.length} onglets de l’ancien admin`}><OldTabs /></Fold>

      <div className="adm2-cards">
        <Block title="Comment tester en sandbox">
          <ol>
            <li>Vérifie que tu es bien dans la bonne sandbox (son nom est écrit en haut de page).</li>
            <li>Règle ce que tu veux dans les pages <strong>Expérience</strong>, <strong>Diffusion</strong> et <strong>Moteurs</strong> (avant : onglets Technique et Expérience).</li>
            <li>Clique sur <strong>« Tester moi-même »</strong> pour lancer le jeu avec tes réglages. N’ouvre pas simplement l’URL publique : elle reste toujours en Production.</li>
            <li>Tes sessions de test apparaissent dans la page <PlaceLink tab="sessions" />, filtrées avec leur environnement et leur contexte.</li>
          </ol>
          <p>Pour confier le test à une personne externe, utilise <strong>« Inviter un testeur »</strong> : le lien et le mot de passe unique sont transmis séparément.</p>
        </Block>
        <Block title="Les 5 bons réflexes">
          <ol>{GOOD_HABITS.map(({ name, text }) => <li key={name}><strong>{NEW_NAMES[name] ?? name}</strong>{NEW_WORDING[name] ?? text}</li>)}</ol>
        </Block>
        <Block title="Ce qui est isolé par sandbox">
          <p>Quand tu changes un réglage dans une sandbox, cela n’affecte ni la Production ni les autres sandbox :</p>
          <ul>{ISOLATED_SETTINGS.map((item) => <li key={item}>{NEW_ISOLATED[item] ?? item}</li>)}</ul>
        </Block>
        <Block title="Ce qui est partagé avec tout le monde">
          <p>Ces éléments ne sont pas cloisonnés : une modification les change pour tout le monde, Production comprise.</p>
          <ul>
            {SHARED_DATA.map(({ name, text }) => <li key={name}><strong>{name}</strong>{NEW_SHARED[name] ?? text}</li>)}
            <li><strong>Identifiants des personnages (voix, visages, avatars)</strong> : une seule liste pour tous les environnements, dans <PlaceLink tab="character-ids" />.</li>
            <li><strong>Traductions</strong> : les mêmes textes partout. Seule l’ouverture d’une langue se règle par environnement.</li>
          </ul>
        </Block>
        <Block title="Ton compte et tes droits">
          <p>
            Tu es connecté·e en tant que <strong>{profile.display_name}</strong>. Chaque compte admin est rattaché à un environnement par défaut : Benoît et Romed arrivent directement dans leur sandbox, Ulrich arrive en Production.
          </p>
          {canSwitchEnvironments(profile) ? (
            <p>Seul le compte d’Ulrich peut changer de sandbox via le menu déroulant en haut de page. Le changement se fait sans re-login : la page se recharge simplement.</p>
          ) : (
            <p>Le sélecteur d’environnement est masqué pour ton compte. Si tu dois en changer, demande à Ulrich de te connecter avec son compte, ou bien passe par « Tester moi-même » depuis ta sandbox actuelle.</p>
          )}
        </Block>
        <Block title="Coûts et métriques">
          <p>
            Seule la page <PlaceLink tab="sessions" /> permet de choisir un environnement. <PlaceLink tab="alerts" /> ne montre que l’environnement actif. Les autres pages réunissent tous les environnements :
          </p>
          <ul>
            <li><PlaceLink tab="latency" />, <PlaceLink tab="usage" /> et <PlaceLink tab="metrics" /> ont un interrupteur « Inclure les sandboxes ». Éteint, il retire les essais de l’équipe en sandbox, pas les parties des testeurs invités. Au départ, il est allumé sur les deux premières et éteint sur la dernière.</li>
            <li><PlaceLink tab="pipeline" /> n’a pas de filtre : la page liste les parties enregistrées avec le diagnostic, de tous les environnements.</li>
          </ul>
        </Block>
      </div>
    </div>
  );
}

function OldTabs() {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const words = plainText(query).split(" ").filter(Boolean);
    // An address of before is only shown to the person looking for it.
    return OLD_TABS.filter((row) => words.every((word) => row.words.includes(word)))
      .map((row) => ({ ...row, addresses: words.length > 0 && !words.every((word) => row.names.includes(word)) ? row.moved : [] }));
  }, [query]);
  return (
    <section className="adm2-card" aria-label="Où est passé…">
      <div className="adm2-filters">
        <label>Chercher un ancien onglet<input type="search" className="adm2-input adm2-input-wide" placeholder="Ancien nom" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      </div>
      {shown.length === 0 ? <p className="adm2-empty" role="status">Aucun ancien onglet de ce nom.</p> : (
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <thead><tr><th scope="col">Ancien menu et ancien onglet</th><th scope="col">Maintenant</th></tr></thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <span className="adm2-help">{row.menu} › </span>{row.name}
                    {row.addresses.map((path) => <div key={path} className="adm2-help adm2-mono">{path}</div>)}
                  </th>
                  <td><PlaceLink tab={row.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="adm2-help">
        Les anciennes adresses ouvrent toujours la bonne page. Pages nouvelles, sans ancien onglet :{" "}
        {OWN_ADMIN_V2_TABS.map((tab, index) => <span key={tab}>{index > 0 ? ", " : ""}<PlaceLink tab={tab} /></span>)}.
      </p>
    </section>
  );
}
