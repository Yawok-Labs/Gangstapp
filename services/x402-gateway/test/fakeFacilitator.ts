import type { FacilitatorClient } from "@x402/core/server";
import type {
  PaymentPayload,
  PaymentRequirements,
  SettleResponse,
  SupportedResponse,
  VerifyResponse,
} from "@x402/core/types";
import { inspectHederaTransaction } from "@x402/hedera";

export const FAKE_FEE_PAYER = "0.0.9000";

/** Payer = the account debited in the signed transfer. */
export function payerOf(payload: PaymentPayload): string | undefined {
  const transaction = (payload.payload as { transaction?: string }).transaction;
  if (!transaction) return undefined;
  const inspected = inspectHederaTransaction(transaction);
  const debits = [
    ...inspected.hbarTransfers,
    ...Object.values(inspected.tokenTransfers).flat(),
  ].filter((t) => BigInt(t.amount) < 0n);
  return debits[0]?.accountId;
}

/**
 * In-memory facilitator: verifies by decoding the signed transfer and settles
 * by returning a fake transaction id. Counts settlements so tests can prove
 * that a retry was not charged twice.
 */
export class FakeFacilitator implements FacilitatorClient {
  settlements: PaymentPayload[] = [];
  verifications = 0;
  failSettle = false;

  async getSupported(): Promise<SupportedResponse> {
    return {
      kinds: [
        {
          x402Version: 2,
          scheme: "exact",
          network: "hedera:testnet",
          extra: { feePayer: FAKE_FEE_PAYER },
        },
      ],
      extensions: [],
      signers: { "hedera:*": [FAKE_FEE_PAYER] },
    };
  }

  async verify(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
  ): Promise<VerifyResponse> {
    this.verifications++;
    const payer = payerOf(payload);
    if (!payer) return { isValid: false, invalidReason: "invalid_payload" };
    if (payload.accepted.payTo !== requirements.payTo)
      return { isValid: false, invalidReason: "invalid_pay_to", payer };
    return { isValid: true, payer };
  }

  async settle(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
  ): Promise<SettleResponse> {
    const payer = payerOf(payload);
    if (this.failSettle) {
      return {
        success: false,
        errorReason: "transaction_failed",
        transaction: "",
        network: requirements.network,
        ...(payer ? { payer } : {}),
      };
    }
    this.settlements.push(payload);
    return {
      success: true,
      transaction: `${FAKE_FEE_PAYER}@1700000000.${String(this.settlements.length).padStart(9, "0")}`,
      network: requirements.network,
      amount: requirements.amount,
      ...(payer ? { payer } : {}),
    };
  }
}
