import {
  CHARACTERS,
  type Character,
  characterBySerial,
  imagePath,
  metadataPath,
} from "@gangstapp/collection";

/**
 * Live state of the Agent Card collection. Hedera is the source of truth for
 * ownership (CLAUDE.md §7.2): a card is available only while the agent's
 * treasury still holds it on-chain and no paid order has reserved it.
 */

export interface NftHolding {
  serial: number;
  owner: string;
  deleted: boolean;
}

export interface ReceiveCheck {
  ok: boolean;
  /** Why the account cannot receive the card, phrased for the buyer. */
  reason?: string;
}

/** Read access to Hedera, implemented with the Mirror Node (tests use a fake). */
export interface CollectionReader {
  holdings(tokenId: string): Promise<NftHolding[]>;
  /** Whether `accountId` can receive `tokenId` (associated, or free auto-association). */
  canReceive(accountId: string, tokenId: string): Promise<ReceiveCheck>;
}

export interface SaleRefusal {
  code: "unknown_card" | "card_sold" | "card_reserved" | "buyer_is_agent" | "buyer_cannot_receive";
  message: string;
}

export type CardStatus = "available" | "reserved" | "sold";

export interface CardView {
  number: number;
  serial: number;
  id: string;
  name: string;
  role: string;
  species: string;
  crew: string;
  description: string;
  image: string;
  metadata: string;
  status: CardStatus;
  /** Current on-chain owner once sold. */
  owner?: string;
}

interface Reservation {
  serial: number;
  payer: string;
  paymentKey: string;
  expiresAt: number;
}

export interface InventoryOptions {
  tokenId: string;
  treasury: string;
  reader: CollectionReader;
  /** Origin of the web app that serves images and metadata. */
  webOrigin: string;
  /** How long a holdings snapshot is reused for catalogue reads. Default 10s. */
  cacheMs?: number;
  /** How long an unsettled reservation blocks a card. Default 5 min (> Hedera's 180s validity). */
  reservationMs?: number;
  now?: () => number;
}

export class Inventory {
  private readonly reservations = new Map<number, Reservation>();
  private snapshot?: { at: number; holdings: Map<number, NftHolding> };
  private readonly cacheMs: number;
  private readonly reservationMs: number;
  private readonly now: () => number;

  constructor(private readonly options: InventoryOptions) {
    this.cacheMs = options.cacheMs ?? 10_000;
    this.reservationMs = options.reservationMs ?? 5 * 60_000;
    this.now = options.now ?? Date.now;
  }

  get tokenId(): string {
    return this.options.tokenId;
  }

  get treasury(): string {
    return this.options.treasury;
  }

  canReceive(accountId: string): Promise<ReceiveCheck> {
    return this.options.reader.canReceive(accountId, this.options.tokenId);
  }

  /** Card by number (1 of 1: number === serial). */
  character(serial: number): Character | undefined {
    return characterBySerial(serial);
  }

  private async holdings(fresh: boolean): Promise<Map<number, NftHolding>> {
    if (!fresh && this.snapshot && this.now() - this.snapshot.at < this.cacheMs) {
      return this.snapshot.holdings;
    }
    const list = await this.options.reader.holdings(this.options.tokenId);
    const holdings = new Map(list.filter((h) => !h.deleted).map((h) => [h.serial, h]));
    this.snapshot = { at: this.now(), holdings };
    return holdings;
  }

  /** Forget the cached snapshot (after a delivery changed ownership). */
  invalidate(): void {
    this.snapshot = undefined;
  }

  private activeReservation(serial: number): Reservation | undefined {
    const reservation = this.reservations.get(serial);
    if (reservation && reservation.expiresAt <= this.now()) {
      this.reservations.delete(serial);
      return undefined;
    }
    return reservation;
  }

  private status(serial: number, holdings: Map<number, NftHolding>): CardStatus {
    const holding = holdings.get(serial);
    if (!holding || holding.owner !== this.options.treasury) return "sold";
    return this.activeReservation(serial) ? "reserved" : "available";
  }

  private view(character: Character, holdings: Map<number, NftHolding>): CardView {
    const { webOrigin } = this.options;
    const status = this.status(character.number, holdings);
    const owner = holdings.get(character.number)?.owner;
    return {
      number: character.number,
      serial: character.number,
      id: character.id,
      name: character.name,
      role: character.role,
      species: character.species,
      crew: character.crew,
      description: character.description,
      image: new URL(imagePath(character), webOrigin).toString(),
      metadata: new URL(metadataPath(character.id), webOrigin).toString(),
      status,
      ...(status === "sold" && owner ? { owner } : {}),
    };
  }

  async cards(): Promise<CardView[]> {
    const holdings = await this.holdings(false);
    return CHARACTERS.map((character) => this.view(character, holdings));
  }

  async card(serial: number, fresh = false): Promise<CardView | undefined> {
    const character = characterBySerial(serial);
    if (!character) return undefined;
    return this.view(character, await this.holdings(fresh));
  }

  /**
   * Reserves a card for a verified (not yet settled) payment. Re-reads
   * ownership from the Mirror Node so a stale cache can never sell a card
   * twice. Returns why the sale must not go ahead, if it must not.
   */
  async reserve(
    serial: number,
    payer: string,
    paymentKey: string,
  ): Promise<SaleRefusal | undefined> {
    const card = await this.card(serial, true);
    if (!card) return { code: "unknown_card", message: `there is no card #${serial}` };
    const refusal = this.refusal(card, payer, paymentKey);
    if (refusal) return refusal;

    const check = await this.options.reader.canReceive(payer, this.options.tokenId);
    if (!check.ok) {
      return {
        code: "buyer_cannot_receive",
        message: check.reason ?? "the buyer account cannot receive this token",
      };
    }

    this.reservations.set(serial, {
      serial,
      payer,
      paymentKey,
      expiresAt: this.now() + this.reservationMs,
    });
    return undefined;
  }

  /** Cheap checks shared by the pre-payment guard and the reservation. */
  refusal(card: CardView, payer?: string, paymentKey?: string): SaleRefusal | undefined {
    if (card.status === "sold")
      return { code: "card_sold", message: `card #${card.serial} is already sold` };
    const existing = this.activeReservation(card.serial);
    if (existing && existing.paymentKey !== paymentKey) {
      return {
        code: "card_reserved",
        message: `card #${card.serial} is reserved by another order`,
      };
    }
    if (payer === this.options.treasury) {
      return { code: "buyer_is_agent", message: "the agent cannot buy from itself" };
    }
    return undefined;
  }

  reservationFor(paymentKey: string): Reservation | undefined {
    for (const reservation of this.reservations.values()) {
      if (reservation.paymentKey === paymentKey && reservation.expiresAt > this.now()) {
        return reservation;
      }
    }
    return undefined;
  }

  /** Keeps the card blocked until delivery (or refund) finishes. */
  extend(paymentKey: string, ms: number): void {
    const reservation = this.reservationFor(paymentKey);
    if (reservation) reservation.expiresAt = this.now() + ms;
  }

  release(paymentKey: string): void {
    for (const [serial, reservation] of this.reservations) {
      if (reservation.paymentKey === paymentKey) this.reservations.delete(serial);
    }
  }
}

interface MirrorNftsPage {
  nfts: { serial_number: number; account_id: string | null; deleted: boolean }[];
  links: { next: string | null };
}

export function associationRequired(accountId: string, tokenId: string): string {
  return `account ${accountId} must be associated with ${tokenId} before buying: submit a TokenAssociateTransaction (Hedera SDK) or associate it in your wallet. Automatic association is not accepted because its fee would be charged to the seller.`;
}

/** Mirror Node implementation of {@link CollectionReader}. */
export function mirrorCollectionReader(
  baseUrl: string,
  doFetch: typeof fetch = fetch,
): CollectionReader {
  const base = baseUrl.replace(/\/$/, "");
  const get = async <T>(path: string): Promise<T | undefined> => {
    const response = await doFetch(`${base}${path}`, { signal: AbortSignal.timeout(10_000) });
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`mirror node responded ${response.status} for ${path}`);
    return (await response.json()) as T;
  };

  return {
    async holdings(tokenId) {
      const result: NftHolding[] = [];
      let path: string | null = `/api/v1/tokens/${tokenId}/nfts?limit=100&order=asc`;
      while (path) {
        const page: MirrorNftsPage | undefined = await get<MirrorNftsPage>(path);
        if (!page) throw new Error(`token ${tokenId} not found on the mirror node`);
        for (const nft of page.nfts) {
          result.push({
            serial: nft.serial_number,
            owner: nft.account_id ?? "",
            deleted: nft.deleted,
          });
        }
        path = page.links.next;
      }
      return result;
    },

    async canReceive(accountId, tokenId) {
      const account = await get<unknown>(`/api/v1/accounts/${accountId}`);
      if (!account) return { ok: false, reason: `account ${accountId} not found on testnet` };
      const tokens = await get<{ tokens: unknown[] }>(
        `/api/v1/accounts/${accountId}/tokens?token.id=${tokenId}`,
      );
      if ((tokens?.tokens.length ?? 0) > 0) return { ok: true };
      // Automatic association is NOT accepted: its fee (~$0.05) is charged to
      // the sender, which would cost the agent more than the card's price.
      return { ok: false, reason: associationRequired(accountId, tokenId) };
    },
  };
}
