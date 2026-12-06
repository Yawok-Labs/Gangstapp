package hedera

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// Transfer is one HBAR balance change inside a transaction (tinybars, signed).
type Transfer struct {
	Account string `json:"account"`
	Amount  int64  `json:"amount"`
}

// NFTTransfer moves one NFT serial between accounts (nil sender = mint).
type NFTTransfer struct {
	ReceiverAccountID *string `json:"receiver_account_id"`
	SenderAccountID   *string `json:"sender_account_id"`
	TokenID           string  `json:"token_id"`
	SerialNumber      int64   `json:"serial_number"`
}

// Transaction is the part of a Mirror Node transaction the ledger needs.
type Transaction struct {
	TransactionID      string        `json:"transaction_id"`
	ConsensusTimestamp string        `json:"consensus_timestamp"`
	Name               string        `json:"name"`
	Result             string        `json:"result"`
	ChargedTxFee       int64         `json:"charged_tx_fee"`
	MemoBase64         string        `json:"memo_base64"`
	Transfers          []Transfer    `json:"transfers"`
	NFTTransfers       []NFTTransfer `json:"nft_transfers"`
}

// Memo decodes the transaction memo; an undecodable memo is returned empty.
func (t Transaction) Memo() string {
	b, err := base64.StdEncoding.DecodeString(t.MemoBase64)
	if err != nil {
		return ""
	}
	return string(b)
}

// ErrTooManyTransactions is returned when an account has more new transactions
// than one sync may load; raise the limit or sync more often.
var ErrTooManyTransactions = errors.New("too many new transactions for one sync")

// MirrorClient reads public data from a Hedera Mirror Node.
type MirrorClient struct {
	baseURL string
	http    *http.Client
}

// NewMirrorClient returns a client for baseURL (e.g. TestnetMirrorNodeURL).
// A nil httpClient uses a client with a 15 s timeout.
func NewMirrorClient(baseURL string, httpClient *http.Client) *MirrorClient {
	if httpClient == nil {
		httpClient = &http.Client{Timeout: 15 * time.Second}
	}
	return &MirrorClient{baseURL: strings.TrimRight(baseURL, "/"), http: httpClient}
}

const pageSize = 100

// TransactionsAfter returns the account's transactions with a consensus
// timestamp strictly after `after` ("" = from the beginning), oldest first.
// It fails with ErrTooManyTransactions above max transactions.
func (c *MirrorClient) TransactionsAfter(ctx context.Context, account, after string, maxTx int) ([]Transaction, error) {
	if !IsEntityID(account) {
		return nil, fmt.Errorf("invalid account id %q", account)
	}
	query := url.Values{}
	query.Set("account.id", account)
	query.Set("order", "desc")
	query.Set("limit", fmt.Sprint(pageSize))
	if after != "" {
		query.Set("timestamp", "gt:"+after)
	}
	path := "/api/v1/transactions?" + query.Encode()

	var newestFirst []Transaction
	for path != "" {
		var page struct {
			Transactions []Transaction `json:"transactions"`
			Links        struct {
				Next *string `json:"next"`
			} `json:"links"`
		}
		if err := c.get(ctx, path, &page); err != nil {
			return nil, err
		}
		reachedCursor := false
		for _, tx := range page.Transactions {
			if after != "" && CompareTimestamps(tx.ConsensusTimestamp, after) <= 0 {
				reachedCursor = true
				break
			}
			newestFirst = append(newestFirst, tx)
		}
		if len(newestFirst) > maxTx {
			return nil, fmt.Errorf("%w: more than %d for %s", ErrTooManyTransactions, maxTx, account)
		}
		path = ""
		if !reachedCursor && page.Links.Next != nil {
			path = *page.Links.Next
		}
	}

	oldestFirst := make([]Transaction, len(newestFirst))
	for i, tx := range newestFirst {
		oldestFirst[len(newestFirst)-1-i] = tx
	}
	return oldestFirst, nil
}

// get fetches a Mirror Node path. Only relative /api/v1 paths are followed, so
// a pagination link can never point the client at another host.
func (c *MirrorClient) get(ctx context.Context, path string, out any) error {
	if !strings.HasPrefix(path, "/api/v1/") {
		return fmt.Errorf("refusing mirror node path %q", path)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.baseURL+path, http.NoBody)
	if err != nil {
		return fmt.Errorf("mirror node request: %w", err)
	}
	req.Header.Set("Accept", "application/json")
	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("mirror node %s: %w", path, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 1<<16))
		return fmt.Errorf("mirror node %s: status %d", path, resp.StatusCode)
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 16<<20)).Decode(out); err != nil {
		return fmt.Errorf("mirror node %s: decode: %w", path, err)
	}
	return nil
}
