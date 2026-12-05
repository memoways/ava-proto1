/**
 * Memory references of the souvenirs a character received (memories lot 2).
 *
 * Read from the « ### SOUVENIR » heading of each sent souvenir, with the same
 * reader as the video « Timeline » field, so both sides share one format
 * (`max:J-1.11`). The embeddings row id is never used: rows are replaced at
 * every synchronisation.
 */
import { parseVideoMemoryRefs } from "../../supabase/functions/_shared/videoMetadata";

const SOUVENIR_HEADING = /^###[ \t]+SOUVENIR\b/i;

/** References named by the souvenir headings of one indexed unit. */
export function souvenirHeadingRefs(content: string): string[] {
  const headings = content.split("\n").map((line) => line.trim()).filter((line) => SOUVENIR_HEADING.test(line));
  return parseVideoMemoryRefs(headings.join("\n")).refs;
}

/** References of several units, in the order given (search rank), without duplicates. */
export function orderedMemoryRefs(contents: readonly string[]): string[] {
  return [...new Set(contents.flatMap(souvenirHeadingRefs))];
}
