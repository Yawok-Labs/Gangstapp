-- Agent ledger (CLAUDE.md §5, ADR 0007). One row per leg of an on-chain
-- transaction of the agent's account: the HBAR that moved (flow) and the
-- network fee the agent paid (fee). Amounts are tinybars, always positive;
-- the kind gives the direction.
CREATE TABLE ledger_entries (
    id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    network              text        NOT NULL,
    agent_account        text        NOT NULL,
    transaction_id       text        NOT NULL,
    consensus_timestamp  text        NOT NULL,
    -- Exact consensus time in nanoseconds since the epoch (timestamptz keeps
    -- only microseconds); consensus_at is the same instant for humans.
    consensus_ns         bigint      NOT NULL,
    consensus_at         timestamptz NOT NULL,
    leg                  text        NOT NULL CHECK (leg IN ('flow', 'fee')),
    kind                 text        NOT NULL CHECK (kind IN ('revenue', 'refund', 'expense', 'funding', 'withdrawal')),
    category             text        NOT NULL,
    asset                text        NOT NULL DEFAULT 'HBAR',
    amount_tinybar       bigint      NOT NULL CHECK (amount_tinybar > 0),
    counterparty         text        NOT NULL DEFAULT '',
    counterparty_is_team boolean     NOT NULL DEFAULT false,
    eligible_revenue     boolean     NOT NULL DEFAULT false,
    tx_name              text        NOT NULL,
    tx_result            text        NOT NULL,
    memo                 text        NOT NULL DEFAULT '',
    recorded_at          timestamptz NOT NULL DEFAULT now(),
    -- A consensus timestamp identifies one transaction (child transactions
    -- share a transaction id, not a timestamp): replays are no-ops.
    CONSTRAINT ledger_entries_unique_leg UNIQUE (network, agent_account, consensus_ns, leg),
    CONSTRAINT ledger_entries_eligible_is_revenue CHECK (NOT eligible_revenue OR kind = 'revenue')
);

CREATE INDEX ledger_entries_by_agent_time
    ON ledger_entries (network, agent_account, consensus_ns DESC);

-- How far each agent's account has been read on the Mirror Node.
CREATE TABLE ledger_sync (
    network                  text        NOT NULL,
    agent_account            text        NOT NULL,
    last_consensus_timestamp text        NOT NULL,
    last_consensus_ns        bigint      NOT NULL,
    last_consensus_at        timestamptz NOT NULL,
    synced_at                timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (network, agent_account)
);
