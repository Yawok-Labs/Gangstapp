import {
  AccountId,
  Client,
  Hbar,
  HbarUnit,
  NftId,
  type PrivateKey,
  TokenId,
  TransferTransaction,
} from "@hiero-ledger/sdk";

import type { AgentTreasury } from "./delivery.js";

/**
 * Hedera implementation of {@link AgentTreasury}: the agent signs NFT
 * deliveries and refunds with its own key. Testnet only.
 */
export function hederaAgentTreasury(agentId: string, agentKey: PrivateKey): AgentTreasury {
  const client = Client.forTestnet().setOperator(AccountId.fromString(agentId), agentKey);
  // Transfers cost a fraction of a cent; cap fees so a bug cannot drain the agent.
  client.setDefaultMaxTransactionFee(new Hbar(2));

  return {
    async transferNft(tokenId, serial, to) {
      const response = await new TransferTransaction()
        .addNftTransfer(new NftId(TokenId.fromString(tokenId), serial), agentId, to)
        .setTransactionMemo(`Gangstapp Agent Card #${serial}`)
        .execute(client);
      await response.getReceipt(client);
      return response.transactionId.toString();
    },

    async refund(to, tinybar) {
      const amount = Hbar.from(tinybar.toString(), HbarUnit.Tinybar);
      const response = await new TransferTransaction()
        .addHbarTransfer(agentId, amount.negated())
        .addHbarTransfer(to, amount)
        .setTransactionMemo("Gangstapp refund: card could not be delivered")
        .execute(client);
      await response.getReceipt(client);
      return response.transactionId.toString();
    },
  };
}
