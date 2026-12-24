import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useReceivedPreview, type ReceivedPreviewInput } from "@/components/admin/characters/runtime/useReceivedPreview";
import { DEFAULT_SHEET_COMPRESSION, SHEET_COMPRESSION_LABELS } from "@/agents/sheetCompression";

/**
 * « Voir ce que reçoit le personnage » (lot H): the counterpart of the GM
 * preview. Compiles the stored sheet with the character's initial state and the
 * same identity, gravity and transfer rules as the game (souvenirs lot 1: the
 * preview no longer under-counts the rules). « Simuler un tour long » adds what a
 * deep turn carries: ≈ 1 000 characters of history, a full memory, a phone
 * transfer, the typed question and the souvenirs `query-rag` really returns for
 * it. Nothing is sent to any model, nothing is written.
 */
export function CharacterReceivedPreview({ characterId, characterName, stateProfile, sheetCompression = DEFAULT_SHEET_COMPRESSION }: ReceivedPreviewInput) {
  const {
    open, rows, prompt, error, warnings, longTurn, setLongTurn, question, setQuestion, summary, replyBlock, busy, coverage, compile, toggle,
  } = useReceivedPreview({ characterId, characterName, stateProfile, sheetCompression });

  return (
    <div className="space-y-2" data-testid="character-received">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium">Ce que reçoit {characterName}</p>
        <Button type="button" size="sm" variant="outline" onClick={() => void toggle()} aria-expanded={open}>
          <Eye className="mr-1 h-3.5 w-3.5" />{open ? "Masquer" : "Voir ce que reçoit le personnage"}
        </Button>
      </div>
      {open && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5">
            <Checkbox checked={longTurn} onCheckedChange={(checked) => setLongTurn(checked === true)} aria-label="Simuler un tour long" />
            Simuler un tour long
          </label>
          {longTurn && (
            <Input value={question} onChange={(event) => setQuestion(event.target.value)} className="h-7 min-w-[16rem] flex-1 text-xs" aria-label="Question du joueur simulée" />
          )}
          <Button type="button" size="sm" variant="secondary" disabled={busy || (longTurn && !question.trim())} onClick={() => void compile(longTurn)}>
            {busy ? "Calcul…" : "Recalculer"}
          </Button>
        </div>
      )}
      {open && error && <p className="text-xs text-amber-300/90">{error}</p>}
      {open && rows && (
        <>
          {warnings.map((warning) => (
            <p key={warning.code} role="alert" className="rounded border border-destructive/60 px-2 py-1 text-xs text-destructive">⚠ {warning.message}</p>
          ))}
          <p className="text-[11px] text-muted-foreground">
            Ordre de priorité écrit en tête du prompt : 1 faits de la fiche › 2 cadre › 3 état de l'application › 4 parole du tour.
            {longTurn
              ? " Tour long simulé : historique ≈ 1 000 car., mémoire pleine, retour de transfert, question saisie, vrais souvenirs."
              : " Ici l'état initial du radar et aucun historique : « absent (section_vide) » veut dire « non simulé », cochez « Simuler un tour long » pour voir la place qui reste en jeu."}
          </p>
          {summary && <p className="text-[11px]" data-testid="character-received-summary">Prompt système : {summary}</p>}
          {coverage && (
            <div className="space-y-1 text-[11px]" data-testid="character-received-sheet-coverage">
              <p>
                Niveau en jeu : <strong>{SHEET_COMPRESSION_LABELS[coverage.level].label}</strong>
                {coverage.level !== sheetCompression ? " (recalculer pour voir le niveau choisi)" : ""}
                {" · "}part de la fiche envoyée : {Math.round(coverage.value.share * 100)} % ({coverage.value.sentChars} car. sur {coverage.value.chars})
              </p>
              <table className="w-full">
                <thead><tr className="text-left text-muted-foreground"><th>Champ de la fiche</th><th className="text-right">Envoyé</th><th className="text-right">Part</th></tr></thead>
                <tbody>
                  {coverage.value.fields.map((field) => (
                    <tr key={field.key} className={field.sentChars ? "" : "text-muted-foreground"}>
                      <td>{field.label}</td>
                      <td className="text-right">{field.sentChars} / {field.chars}</td>
                      <td className="text-right">{Math.round((field.sentChars / field.chars) * 100)} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {replyBlock && (
            <p className={`text-[11px] ${replyBlock.tooLong ? "text-destructive" : ""}`} data-testid="character-received-reply-block">{replyBlock.text}</p>
          )}
          <table className="w-full text-[11px]">
            <thead><tr className="text-left text-muted-foreground"><th>Niveau</th><th>Couche</th><th>Provenance</th><th className="text-right">Car.</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className={row.included ? "" : "text-muted-foreground"}>
                  <td>{row.rank === 0 ? "contrat" : row.rank === 5 ? "contexte" : row.rank}</td>
                  <td>{row.label}</td>
                  <td>{row.source}</td>
                  <td className="text-right">{row.included ? `${row.chars}${row.truncated ? " (coupé)" : ""}` : `absent${row.omissionReason ? ` (${row.omissionReason === "budget_contexte_epuise" ? "manque de place" : row.omissionReason})` : ""}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Textarea value={prompt} readOnly className="min-h-[240px] font-mono text-xs" aria-label={`Prompt reçu par ${characterName}`} />
        </>
      )}
    </div>
  );
}
