import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { Fold } from "@/components/adminV2/Levels";
import { useRead } from "@/components/adminV2/useRead";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { displayNameForCharacter, AVA_CHARACTER_KEYS } from "@/services/characterRegistry";
import type { EnvironmentId } from "@/services/environmentContext";
import { productionGaps, readGapRows, type ProductionGap, type SettingSource } from "@/services/productionGaps";

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;
const WORDS: Record<string, string> = { smartphone: "Smartphone", tablet: "Tablette", desktop: "Ordinateur" };
const owner = (of: string) => of.split(" · ").map((name) => (AVA_CHARACTER_KEYS.includes(name) ? displayNameForCharacter(name) : WORDS[name] ?? name)).join(" · ");

async function readPage(page: string, environment: EnvironmentId) {
  const { default: sources } = await import("./settingSources.json");
  const byPage = sources as unknown as Record<string, SettingSource[]>;
  const mine = byPage[page];
  const keys = [...new Set(mine.map((source) => source[1]))];
  const rows = await readGapRows(keys, environment);
  // Several pages write in the same object: a field named by another page is listed there.
  const others = Object.entries(byPage).flatMap(([id, list]) => (id === page ? [] : list.filter((source) => keys.includes(source[1]))));
  const elsewhere = new Set(productionGaps(rows, others, environment).filter((gap) => gap.label !== null).map((gap) => `${gap.key} ${gap.path}`));
  const gaps = productionGaps(rows, mine, environment).filter((gap) => gap.label !== null || !elsewhere.has(`${gap.key} ${gap.path}`));
  return { gaps, at: new Date() };
}

/** « Différent de la production », on demand and read only, above the page, whose drafts stay. */
export function ProductionGaps({ page, environment }: { page: string; environment: EnvironmentId }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="adm2-stack adm2-gaps">
      <div>
        <button type="button" className="adm2-button" aria-expanded={shown} onClick={() => setShown(!shown)}>
          {shown ? "Masquer les différences avec la production" : "Différent de la production ?"}
        </button>
      </div>
      {shown ? <GapList page={page} environment={environment} /> : null}
    </div>
  );
}

function GapList({ page, environment }: { page: string; environment: EnvironmentId }) {
  const { value, error, reload } = useRead(useCallback(() => readPage(page, environment), [page, environment]));
  const named = value?.gaps.filter((gap) => gap.label !== null && gap.stored === "both") ?? [];
  const oneSided = value?.gaps.filter((gap) => gap.label !== null && gap.stored !== "both") ?? [];
  const unnamed = value?.gaps.filter((gap) => gap.label === null) ?? [];
  return (
    <section className="adm2-card adm2-stack" aria-label="Différent de la production" data-testid="production-gaps">
      <div className="adm2-line">
        <p className="adm2-help">
          Valeurs telles qu’elles sont enregistrées, lecture seule : vos changements non enregistrés n’y sont pas.
          {value ? ` Lu à ${value.at.toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" })}.` : ""}{" "}
          <Link to={adminV2TabPath("compare-environments")}>Comparer tous les environnements</Link>
        </p>
        <button type="button" className="adm2-button" onClick={reload}>Relire</button>
      </div>
      {error ? <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Comparaison impossible.</strong> {error}{value ? " La liste ci-dessous date de la lecture précédente." : ""}</p> : null}
      {!value && !error ? <p className="adm2-help" role="status">Lecture des deux environnements…</p> : null}
      {value ? (
        <>
          <p role="status">
            <strong>{named.length === 0 && oneSided.length > 0 ? `${plural(oneSided.length, "réglage")} ${oneSided.length > 1 ? "enregistrés" : "enregistré"} d’un seul côté, à vérifier. Aucune autre différence.` : named.length === 0 ? "Aucun réglage de cette page n’a une autre valeur qu’en production." : `${plural(named.length, "réglage")} ${named.length > 1 ? "différents" : "différent"} de la production.`}</strong>
          </p>
          {named.length > 0 ? <GapTable gaps={named} /> : null}
          {oneSided.length > 0 ? (
            <Fold title="Enregistrés d’un seul côté" note={plural(oneSided.length, "champ")} open={named.length === 0}>
              <p className="adm2-help">De l’autre côté, le jeu prend sa valeur par défaut : elle peut être la même.</p>
              <GapTable gaps={oneSided} />
            </Fold>
          ) : null}
          {unnamed.length > 0 ? (
            <Fold title="Autres champs, sans nom à l’écran" note={plural(unnamed.length, "champ")}>
              <p className="adm2-help">Ils sont enregistrés avec les réglages de cette page, et aucune page ne les montre.</p>
              <GapTable gaps={unnamed} />
            </Fold>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function GapTable({ gaps }: { gaps: readonly ProductionGap[] }) {
  return (
    <div className="adm2-table-scroll" tabIndex={0} role="group" aria-label="Différences">
      <table className="adm2-table">
        <thead><tr><th scope="col">Réglage</th><th scope="col">Ici</th><th scope="col">En production</th></tr></thead>
        <tbody>
          {gaps.map((gap) => (
            <tr key={`${gap.key} ${gap.of} ${gap.path}`}>
              <th scope="row">{gap.label ?? <code>{gap.key} · {gap.path}</code>}{gap.of ? <span className="adm2-help"> {owner(gap.of)}</span> : null}</th>
              <td>{gap.here}</td>
              <td>{gap.production}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
