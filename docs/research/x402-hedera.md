# x402 + agentes en Hedera — recursos (investigación 2026-12-03)

## Facilitadores con Hedera
| Facilitador | URL | Red | Notas |
|---|---|---|---|
| x402 oficial | https://x402.org/facilitator | hedera:testnet | Sin API key, solo testnet |
| Blocky402 | https://api.testnet.blocky402.com / https://api.blocky402.com | testnet + mainnet | Sin API key, MIT, self-hostable |
| Launa (antes Ax402) | https://testnet.facilitator.launa.dev / subdominio propio en mainnet | testnet + mainnet | Mainnet requiere cuenta gratis; dashboard, SDK, MCP, paywall |
| amnt | https://testnet.facilitator.amnt.io / https://facilitator.amnt.io | testnet + mainnet | Open source, dashboard |
Lista oficial: https://docs.hedera.com/solutions/ai/x402/facilitators

## Servicios x402 que cobran en Hedera (para que el agente gaste)
- hbar402 — datos de mercado/red Hedera por llamada (HBAR/USDC) — github.com/OkeyAmy/hbar402
- ClawPay — marketplace de herramientas MCP pagadas con USDC vía x402 + plugin para Hedera Agent Kit (testnet) — clawpay-docs.vercel.app
- HOL Registry Broker — créditos comprables vía x402 o HBAR para registrar/chatear con agentes — hol.org/registry
- AgentGate — pasaporte NFT de identidad pagado con HBAR vía x402 (testnet) — github.com/spreadzp/agentgate
- Ganadores bounty x402 (testnet, ago 2026): Pinout (cómputo GPU por segundo), Tally (esquema upto), Xorv (cuota de IA en alquiler), Qisma (agregador multi-API), Mystic (VPN por minuto)
- Proyectos ETHGlobal Lisbon 2026: AgentRouter (inferencia LLM pagada en HBAR/USDC), Rebalanced (agente DeFi que paga datos vía Blocky402)

## Código de referencia
- hedera-dev/x402-inference-pay-per-request-poc (Agent Kit + x402 + LLM local; testnet y mainnet)
- scaffold-hbar template x402-pay-per-use (`npx scaffold-hbar@latest`)
- Paquetes: @x402/hedera, @x402/fetch, @x402/core; hedera-agent-kit v4 (+ MCP)
- USDC: testnet 0.0.429274, mainnet 0.0.456858; HBAR = asset 0.0.0

## Descubrimiento e identidad
- HOL Registry Broker (HCS-10 / HCS-14 UAID, también indexa ERC-8004 y x402)
- UCP: manifiesto en /.well-known/ucp
- Hedera Agent Accounts: límites de gasto y lista de destinatarios on-chain

## Ojo
- Bazaar de Coinbase / Agentic.Market son mayormente Base/Solana; los vendedores en Hedera son pocos y casi todos testnet o proyectos de hackathon que pueden apagarse.
