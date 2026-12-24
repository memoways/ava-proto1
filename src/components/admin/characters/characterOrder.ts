import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";

const plain = (text: string) => text.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export interface OrderedCharacter<T> { key: string; name: string; item: T | null }

/** Registered characters first, in their order and even without a row (« Max Lorenzo » is Max), then the other rows. */
export function inRegistryOrder<T>(items: readonly T[], nameOf: (item: T) => string): Array<OrderedCharacter<T>> {
  const left = [...items];
  const known = AVA_CHARACTER_REGISTRY.entries.map(({ key, displayName }): OrderedCharacter<T> => {
    const index = left.findIndex((item) => plain(nameOf(item)).split(/\s+/)[0] === key);
    return { key, name: displayName, item: index < 0 ? null : left.splice(index, 1)[0] };
  });
  return [...known, ...left.map((item) => ({ key: nameOf(item), name: nameOf(item), item }))];
}
