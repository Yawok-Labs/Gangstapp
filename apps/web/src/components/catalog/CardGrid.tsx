import Image from "next/image";

import { CHARACTERS, imagePath } from "@gangstapp/collection";

import { type Dictionary, format, roleLabel, speciesLabel } from "@/i18n";
import type { LiveCard } from "@/lib/gateway.server";

import styles from "./CardGrid.module.css";

export interface CardGridProps {
  t: Dictionary;
  /** Live statuses by serial; undefined when the gateway is unavailable. */
  live?: readonly LiveCard[];
}

const hashscanAccount = (id: string) => `https://hashscan.io/testnet/account/${id}`;

/** The 23 Agent Cards with their on-chain status (or "unknown" when not available). */
export function CardGrid({ t: dictionary, live }: CardGridProps) {
  const t = dictionary.pages.collection;
  const bySerial = new Map(live?.map((card) => [card.serial, card]));
  return (
    <ul className={styles.grid}>
      {CHARACTERS.map((character) => {
        const card = bySerial.get(character.number);
        const status = card?.status ?? "unknown";
        return (
          <li key={character.id} className={styles.card} data-status={status}>
            <article aria-labelledby={`card-${character.id}`} className={styles.body}>
              <div className={styles.portrait}>
                <Image
                  src={imagePath(character)}
                  alt={format(t.portraitAlt, {
                    name: character.name,
                    species: speciesLabel(dictionary, character.species),
                  })}
                  width={136}
                  height={136}
                  className={styles.art}
                />
              </div>
              <p className={styles.number}>
                {format(t.number, { number: String(character.number).padStart(3, "0") })}
              </p>
              <h2 id={`card-${character.id}`} className={styles.name}>
                {character.name}
              </h2>
              <p className={styles.role}>
                {roleLabel(dictionary, character.role)} · {character.crew}
              </p>
              <p className={styles.status} data-status={status}>
                {t.status[status]}
              </p>
              {card?.owner ? (
                <p className={styles.owner}>
                  {t.owner}{" "}
                  <a href={hashscanAccount(card.owner)} target="_blank" rel="noreferrer">
                    {card.owner}
                  </a>
                </p>
              ) : null}
            </article>
          </li>
        );
      })}
    </ul>
  );
}
