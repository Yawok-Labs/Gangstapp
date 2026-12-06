import {
  AccountId,
  Client,
  Hbar,
  type PrivateKey,
  TopicId,
  TopicMessageSubmitTransaction,
} from "@hiero-ledger/sdk";

import type { TopicSink } from "./ledgerPublisher.js";

/** Memo on every submission, so the ledger can recognise them. */
export const HCS_LEDGER_MEMO = "Gangstapp HCS ledger";

/** The agent signs each message with its own key (it is the topic's submit key). Testnet only. */
export function hederaTopicSink(agentId: string, agentKey: PrivateKey, topicId: string): TopicSink {
  const client = Client.forTestnet().setOperator(AccountId.fromString(agentId), agentKey);
  // A message costs a fraction of a cent; cap fees so a bug cannot drain the agent.
  client.setDefaultMaxTransactionFee(new Hbar(1));
  const topic = TopicId.fromString(topicId);
  return {
    async submit(message) {
      const response = await new TopicMessageSubmitTransaction()
        .setTopicId(topic)
        .setMessage(message)
        .setTransactionMemo(HCS_LEDGER_MEMO)
        .execute(client);
      await response.getReceipt(client);
      return response.transactionId.toString();
    },
  };
}
