import { CHARACTERS } from "@gangstapp/collection";
import { describe, expect, it } from "vitest";

import { en } from "./dictionaries/en";
import { es } from "./dictionaries/es";
import { roleLabel, speciesLabel } from "./index";

type Tree = string | readonly Tree[] | { readonly [key: string]: Tree };

/** Every leaf string with its path, e.g. ["pages.collection.title", "Agent Collection"]. */
function leaves(tree: Tree, path = ""): [string, string][] {
  if (typeof tree === "string") return [[path, tree]];
  const entries = Array.isArray(tree)
    ? tree.map((value, index) => [String(index), value] as const)
    : Object.entries(tree);
  return entries.flatMap(([key, value]) => leaves(value as Tree, path ? `${path}.${key}` : key));
}

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const marks = (text: string) => (text.match(/`/g) ?? []).length;

describe("Spanish dictionary", () => {
  const english = new Map(leaves(en));
  const spanish = new Map(leaves(es));

  it("has exactly the same keys and list lengths as English", () => {
    expect([...spanish.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it("keeps every placeholder and code mark, and has no empty strings", () => {
    for (const [key, text] of spanish) {
      const source = english.get(key) ?? "";
      expect(text.trim(), key).not.toBe("");
      expect(placeholders(text), key).toEqual(placeholders(source));
      expect(marks(text), key).toBe(marks(source));
    }
  });
});

describe("card labels", () => {
  it("translate every role and species of the collection", () => {
    for (const character of CHARACTERS) {
      for (const t of [en, es]) {
        expect(Object.keys(t.cards.roles), character.role).toContain(character.role);
        expect(Object.keys(t.cards.species), character.species).toContain(character.species);
      }
    }
    expect(roleLabel(es, "BOSS")).toBe("JEFE");
    expect(speciesLabel(es, "Gorilla")).toBe("un gorila");
    expect(roleLabel(es, "UNKNOWN")).toBe("UNKNOWN");
  });
});
