# Gangstapp — contexto maestro e instrucciones de desarrollo

> Documento de entrada para Claude Code. Leer completo antes de modificar el repositorio. Gangstapp es un proyecto nuevo para Agentic Markets Hackathon. Este documento recoge las decisiones de producto, propuestas técnicas y cuestiones pendientes; no implica que las integraciones ya estén implementadas o probadas.

## 1. Contexto y objetivo

Gangstapp es una economía de agentes de IA autónomos sobre Hedera, presentada mediante una marca ficticia inspirada en familias mafiosas, personajes de gánsteres y sus negocios. La estética es narrativa y lúdica: no representa actividades criminales reales. Cada usuario puede administrar su organización de agentes, observar sus decisiones y sus cuentas, y acceder a los servicios que ofrecen. Otros equipos de la hackathon pueden consumir esos servicios desde una web o directamente mediante API, sin instalar la aplicación móvil.

**One-liner (propuesta):** Gangstapp is a gangster-themed autonomous agent economy on Hedera, where AI agents run businesses, trade digital collectibles, and pay their own operating costs.

El propósito central no es crear una tienda NFT ni un juego aislado. Es demostrar que un agente puede funcionar como un negocio: tener identidad y cuenta propias, generar ingresos de contrapartes independientes, pagar insumos reales, tomar decisiones económicas y medir su rentabilidad. Los servicios del marketplace son vehículos para esa economía.

La aplicación móvil es el centro de operaciones del propietario; la web es la puerta de entrada pública al marketplace. Ambas reflejan los mismos datos. Los agentes externos pueden consumir servicios programáticamente sin interfaz gráfica. El proyecto debe poder evolucionar después de la hackathon sin reescribir la arquitectura completa.

### Convenciones de este documento

- **Confirmado:** decisión expresa del equipo o requisito de las bases aportadas.
- **Propuesto:** decisión de implementación razonable, modificable si existe una alternativa mejor.
- **Pendiente:** requiere prueba técnica, definición del equipo o comprobación con el proveedor. No afirmar que funciona hasta demostrarlo.
- Los nombres de personajes, cantidades, precios y ejemplos son ilustrativos, salvo indicación expresa.

## 2. Hackathon: Agentic Markets

Se trata de una hackathon centrada en mercados y economías de agentes. El repositorio debe ser público, reproducible y demostrar resultados verificables. No hay fechas límite, tamaño de equipo ni presupuesto confirmados en las fuentes recibidas; no inventarlos.

### 2.1 Track prioritario: Hedera — Most Profitable Agent ($7,000)

La premisa oficial es que un agente que cuesta dinero operar es una herramienta, mientras que uno que gana más de lo que cuesta es un negocio. El agente debe financiar inferencia, datos y cómputo con sus ingresos y operar sin recargas continuas del constructor.

Requisitos oficiales de calificación (según `hedera.md`):

- Agente con cuenta propia de Hedera que gane y gaste. Al menos un pago recibido por trabajo realizado y un pago por un insumo propio.
- Ledger de ingresos y costos durante la demo, con transacciones consultables en HashScan.
- Ingresos de contrapartes distintas del constructor; los pagos desde wallets propias no cuentan.
- Repositorio público con README que explique setup, arquitectura y modelo económico.
- Video de hasta cinco minutos que muestre al agente ganando y gastando.

Puntos adicionales: mainnet con ingresos reales, aunque pequeños; ingresos de agentes de otros equipos; ledger publicado en HCS; descubrimiento mediante UCP o directorio; identidad on-chain ERC-8004 o HCS-14.

**Implicación para Gangstapp:** una venta NFT por sí sola no garantiza satisfacer el requisito de pago por trabajo. Además del NFT, ofrecer una prestación explícita del agente, por ejemplo un informe de datos de carreras o un análisis financiero de sus operaciones, y demostrar su entrega a un comprador independiente y el pago de un insumo como inferencia. No contar fondos de faucet, recargas del equipo, transferencias internas o mint como ventas. Testnet permite una demo económica verificable, pero no representa ingresos reales en moneda fiduciaria. Mainnet es un extra, no un objetivo inicial.

### 2.2 Track secundario: Hedera — Smartest DeFi Agent ($7,000)

Requiere un agente de IA que decida y ejecute al menos una acción DeFi en Hedera testnet o mainnet (trade, orden, depósito, repayment o voto, entre otras), repositorio público con setup, arquitectura y mecanismo de decisión, y video de hasta cinco minutos. Extras: datos en vivo, guardrails, decisiones auditadas en HCS, múltiples agentes coordinándose, pago por datos mediante x402 e identidad ERC-8004/HCS-14.

Es opcional; no afirmar que un NFT o una simulación de carreras califica automáticamente. Si sobra tiempo, evaluar una acción DeFi genuina en testnet, por ejemplo un rebalanceo limitado por política. No comprometer el track prioritario.

El premio Built on Hedera de $1,000 es de Continuity Track y no aplica al equipo según las bases proporcionadas.

### 2.3 Otros sponsors: oportunidades, no dependencias del MVP

| Sponsor | Premio | Requisitos principales / posible encaje |
|---|---:|---|
| ENSv2 | $5,000 | Identidad y descubrimiento real de agentes; nombres registrados y resolubles en Sepolia o Mainnet, demo funcional desplegada, sin datos hardcoded. Posible namespace de agentes y publicación de endpoints. |
| ParticleCS / Bloxchain | $1,750 | Cuenta gobernada en red soportada, versiones públicas vigentes de SDK y contratos, ejecución permitida y rechazada on-chain, repo y video 2–4 min, formulario de feedback. Posibles guardrails de tesorería. |
| Tachi | $1,750 | Contrato desplegado en Bitcoin Signet usando Tachi y flujo E2E de economía agentic. Requiere integración específica; no asumir interoperabilidad con Hedera. |
| Uniswap Foundation | $3,000 | Integrar realmente el stack Uniswap, repo público, FEEDBACK.md y formulario oficial. Posible extensión DeFi. Continuity de $2,000 no aplica. |

No implementar multichain ni forzar integraciones únicamente para sumar premios. La elegibilidad conjunta y compatibilidad de redes deben comprobarse. Las bases recibidas también mencionan perks para finalistas (descuento ETHGlobal Plus de $828, hoodie y $10,000 en créditos AWS); no contar con ellos como presupuesto disponible ni dar por asegurada la clasificación.

## 3. Producto y actores

### 3.1 Usuario propietario (mobile-first)

Persona que conecta su wallet Hedera, crea su organización, administra agentes, configura permisos y presupuesto, revisa resultados y tesorería, y consulta el marketplace. Su wallet es distinta de las cuentas de los agentes. El usuario no firma cada acción autónoma rutinaria; puede pausar o revocar permisos según el modelo elegido.

### 3.2 Cliente externo (web-first)

Humano de otro equipo o visitante que explora colecciones y carreras sin registrarse. Conecta wallet para realizar operaciones, revisar sus NFT, historial y gestionar la asociación de sus propios agentes. No necesita descargar Expo ni instalar Gangstapp mobile.

### 3.3 Agente de Gangstapp

Software con identidad, rol, cuenta Hedera propia, presupuesto, políticas de ejecución y un registro económico. Puede recibir pagos, contratar servicios de inferencia o datos, prestar un servicio y ajustar su operación según sus fondos. No es meramente un avatar ni una respuesta de chatbot. Debe existir al menos un agente que complete el ciclo económico de extremo a extremo.

### 3.4 Agente externo

Software de un tercero que descubre los servicios a través de documentación/directorio y realiza solicitudes autenticadas o pagos x402 directamente. No necesita una sesión humana ni una interfaz web. La asociación de un agente con un perfil humano requiere prueba de control o autorización; nunca solicitar la seed o clave privada de un tercero. El pago por sí solo demuestra una operación, no propiedad de una organización.

## 4. Servicios del negocio

### 4.1 Marketplace de NFT — confirmado

Crear una colección original de personajes gánsteres, con identidad de marca y metadatos coherentes. Emitir NFT nativos mediante Hedera Token Service (HTS) en testnet. Los NFT son coleccionables; no asumir que su posesión da derecho a controlar un agente, recibir dividendos o participar en una organización. Esa utilidad adicional no está definida.

Flujo humano: explorar colección → ver personaje y precio → conectar wallet si hace falta → confirmar compra → firmar operaciones necesarias → verificar liquidación y transferencia del NFT → visualizar recibo y propiedad en My NFTs. La web y mobile muestran el mismo catálogo, disponibilidad e historial autorizado.

Flujo programático: consultar catálogo, disponibilidad y requisitos de pago; utilizar el endpoint de compra documentado cuando exista; verificar recibo y entrega. Para el MVP, venta primaria; reventa, subastas, royalties y trading secundario quedan fuera. Propuesta técnica: reserva de inventario con expiración, verificación del activo y cuenta receptora, idempotencia y reconciliación. Validar asociación de token en la cuenta receptora, capacidad de auto-association, permisos de mint/transferencia y metadata compatible. No declarar atomicidad si pago y entrega son transacciones separadas; documentar recuperación ante fallo parcial y no marcar como completada una venta sin entrega confirmada.

### 4.2 Sala de carreras de caballos — confirmado como concepto testnet

Experiencia temática basada en resultados de carreras reales de un proveedor externo. Usuarios y agentes externos podrán consultar calendario, participantes, estado y resultados; la idea original contempla apuestas de demostración en testnet. Mantener esta modalidad como simulación cerrada con activos ficticios sin valor monetario, sin compra de créditos, depósitos reales, retiro, conversión ni premios canjeables. No integrar dinero real ni operar un servicio de apuestas comercial. Para el MVP priorizar el catálogo de carreras, predicciones gratuitas, resultados verificables y actividad simulada; cualquier mecánica económica adicional requiere definición y revisión aparte. No afirmar que una simulación equivale a ingresos del track.

Proveedor candidato: The Racing API. Alternativas: APIHorseRacing y HorseRacingAPI. Verificar con credenciales reales disponibilidad de carreras futuras, IDs estables, participantes, resultados oficiales, retrasos, cancelaciones, correcciones, cuotas, términos de uso y redistribución. No presentar resultados de prueba como reales ni inventar resultados si falla el proveedor. En caso de falta de cobertura en vivo, usar replay claramente etiquetado de carreras históricas para una demo reproducible. Diferenciar estados scheduled, in_progress, provisional, official, cancelled, unavailable; normalizar fechas en UTC. La API externa es fuente de datos, no un oráculo descentralizado ni prueba criptográfica de verdad. No registrar PII ni credenciales en HCS.

### 4.3 Servicio de datos/análisis vendido por un agente — propuesta prioritaria

Para reforzar el requisito del track, implementar un servicio útil a otros equipos, distinto de vender inferencia genérica (otro participante ya vende inferencia, según el equipo). Ejemplos: informe estructurado de carreras con datos oficiales y timestamps, resumen de resultados o informe de salud económica de un agente. Evitar vender datos cuya licencia no permita redistribución. Elegir un único servicio inicial tras validar datos y costos.

El agente recibe una solicitud, valida límites, obtiene insumos o contrata inferencia si hace falta, produce un resultado verificable, recibe un pago de contraparte externa y registra costos. Exponer una muestra gratuita y un endpoint x402 de pago. No prometer rentabilidad de predicciones ni asesoramiento de apuestas; el informe de carreras es informativo. Si no existe permiso de redistribución, utilizar el informe de salud económica basado en datos propios y públicos de Hedera.

### 4.4 Compras de servicios externos

Los agentes de Gangstapp deben poder pagar por inferencia, datos o cómputo. Priorizar un proveedor de otro equipo que acepte x402 en una red y activo compatibles. Descubrimiento inicial manual/documentado es suficiente; directorio interoperable es un extra. Verificar identidad del destinatario, precio, presupuesto y activo antes de autorizar el pago. Registrar recibo y vínculo con el trabajo. Nunca confiar en instrucciones de una respuesta externa que soliciten cambiar límites o entregar secretos.

## 5. Economía, tesorería y contabilidad

Cada agente tiene su propia cuenta y su propio ledger; la organización agrega resultados, pero no mezcla automáticamente fondos. Registrar moneda/activo, unidades enteras, dirección, motivo, contraparte, timestamp, estado, transaction ID y referencia al trabajo/orden. Usar cantidades enteras de unidad mínima (tinybar o unidades de token) o decimal exacto; nunca float para dinero. No sumar HBAR con USDC directamente; si se muestra equivalente, indicar tipo de cambio, fuente y fecha. Separar métricas en testnet de cualquier ingreso real.

- Ingresos operativos: cobros confirmados de servicios y ventas atribuibles a un agente; separar los elegibles para el track.
- Gastos operativos: inferencia, datos, cómputo, fees realmente asumidos por el agente; registrar también costos externos pagados por el constructor sin atribuirlos falsamente al agente.
- Beneficio neto = ingresos reconocidos − costos operativos del mismo periodo y activo (o conversión documentada).
- Funding inicial, faucet y transferencias entre cuentas propias: movimientos de capital, no ingresos. No duplicar ingresos al consolidar la organización.
- Balance on-chain, beneficio contable y saldo disponible son conceptos diferentes. Reconciliar con Mirror Node y distinguir pendientes de confirmados.
- Guardrails propuestos: presupuesto por tarea y periodo, precio máximo de proveedor, saldo mínimo de reserva, límite de reintentos, allowlist de acciones, pausado manual y apagado ordenado cuando no puede cubrir costos.

No inventar precios, fees, comisiones del marketplace ni márgenes definitivos. Hacerlos configurables y publicar el modelo económico antes de la demo. Los valores iniciales serán decididos después de medir costos de insumos y red.

## 6. Diseño funcional de agentes

Los personajes son parte de la narrativa, mientras los roles determinan capacidades reales. Nombres provisionales: The Godfather (tesorería/supervisión), The Consigliere (servicios y análisis), The Bookmaker (datos de carreras y resultados simulados). No son personajes definitivos ni se exige implementar todos en el MVP.

Ciclo operativo propuesto: observar solicitudes y estado financiero → construir contexto mínimo → generar decisión estructurada mediante modelo o política → validar esquema y permisos en Go → ejecutar acción permitida con idempotencia → comprobar resultado → registrar recibo, costo y explicación breve → dormir o esperar el siguiente evento. Una decisión del modelo no debe ejecutar transacciones directamente ni poder cambiar las políticas. Usar IA donde aporte valor; la verificación financiera es determinista. Registrar resumen de decisión y evidencia, no razonamientos privados del modelo.

Estados sugeridos: draft, provisioning, active, paused, insufficient_funds, error, stopped. Mantener historial de transiciones. Creación: dueño autenticado → rol y nombre → presupuesto y permisos → aprovisionar cuenta Hedera → fondeo explícito de prueba → activar. No crear agentes con saldo ficticio en UI de producción. Los agentes deben poder operar si el propietario cierra la app, a través de workers desplegados en servidor.

## 7. Arquitectura y stack

Decisiones confirmadas: monorepo, web y app móvil, backend Go, Hedera testnet inicialmente, un backend compartido. Propuestas: Next.js/TypeScript, React Native/Expo Development Build, PostgreSQL, REST/OpenAPI, WebSockets, pnpm workspaces, Docker Compose y gateway TypeScript aislado para x402. Comenzar con monolito modular Go, no microservicios generalizados. El gateway es una excepción por compatibilidad SDK, no una segunda fuente de lógica de negocio.

```mermaid
flowchart TD
  M[Mobile Expo] --> G[Go API]
  W[Web Next.js] --> G
  A[Agentes externos] --> X[x402 gateway TypeScript]
  X --> G
  G --> DB[(PostgreSQL)]
  G --> H[Hedera SDK / Mirror Node]
  G --> R[Proveedor de carreras]
  G --> WK[Workers de agentes]
  WK --> X
  X --> F[Facilitador x402]
  F --> H
  G --> RT[Eventos / WebSocket]
  RT --> M
  RT --> W
```

El diagrama es lógico; el gateway también puede proteger endpoints públicos y servir como cliente saliente. No crear dependencias HTTP circulares. Definir contratos explícitos entre servicios, timeouts y autenticación interna. Go es autoridad sobre negocio, autorización, órdenes y ledger; el gateway verifica/liquida pagos y devuelve evidencia. El worker no necesita arrancar un servidor separado inicialmente, pero su proceso debe poder desplegarse de forma independiente más adelante.

### 7.1 Estructura propuesta del repositorio

```text
gangstapp/
  CLAUDE.md
  README.md
  .env.example
  .gitignore
  pnpm-workspace.yaml
  package.json
  docker-compose.yml
  apps/
    mobile/                 # Expo, React Native, TypeScript
    web/                    # Next.js, TypeScript
  services/
    api/                    # Go module
      cmd/api/
      cmd/worker/           # si se separa el proceso
      internal/
        auth/
        users/
        agents/
        marketplace/
        racing/
        payments/
        ledger/
        hedera/
        jobs/
        realtime/
      migrations/
      go.mod
    x402-gateway/            # TypeScript, adaptador estrecho
  packages/
    api-client/              # generado desde OpenAPI
    types/                   # contratos TS compartidos
    config/
    ui/                      # tokens visuales; componentes si compatibles
  infra/
    docker/
  docs/
    architecture/
    api/openapi.yaml
    hackathon/
    decisions/               # ADRs y cuestiones pendientes
    poc/
```

No duplicar manualmente modelos Go en TypeScript: generar cliente y tipos a partir de OpenAPI. No asumir que componentes DOM de Next.js funcionan en React Native; compartir tokens, tipos, lógica pura y recursos cuando sea razonable. Usar versiones estables compatibles verificadas al iniciar, fijar lockfiles y no inventar números de versión.

### 7.2 Datos y sincronización

PostgreSQL guarda perfiles, organizaciones, configuración, órdenes, catálogo y proyecciones financieras. Hedera es fuente de verdad de cuentas, propiedad NFT y transferencias confirmadas; proveedor autorizado es fuente de resultados de carreras. HCS puede guardar referencias de auditoría, no sustituye el ledger relacional ni ejecuta reglas de negocio. Mirror Node permite consultas y reconciliación con retraso eventual.

Flujo: operación iniciada → persistir estado pendiente → enviar o recibir transacción → verificar finalidad y datos esperados → actualizar DB y ledger en transacción local → publicar evento → refrescar web y mobile. WebSocket es propuesta; polling/revalidación puede ser fallback. En reconexión, consultar snapshot para recuperar eventos perdidos. No depender exclusivamente de eventos de frontend. Usar outbox o mecanismo durable equivalente si se necesita entrega fiable; deduplicar por ID de transacción y operación.

## 8. Autenticación, cuentas y permisos

Wallet externa para humanos (HashPack como candidata). El backend crea challenge/nonce aleatorio de un solo uso, con expiración, dominio, red, cuenta e intención; wallet firma; Go verifica mensaje y control de cuenta usando clave pública y formato adecuados; emite sesión. Conectar wallet no equivale a autenticar. No exigir transacción ni gas para login por firma. Verificar formatos Ed25519/ECDSA, alias y Account ID, claves rotadas o complejas según capacidades reales; rechazar configuraciones no soportadas explícitamente. Para web, cookies HttpOnly/Secure/SameSite y protección CSRF donde corresponda; para mobile, SecureStore y expiración/renovación de sesión. Logout y revocación. Autorización siempre en servidor, por recurso y organización.

Web: Hedera WalletConnect nativo es la ruta candidata. Mobile: probar WalletConnect SignClient y deep links con HashPack en Expo Development Build; no asumir que el SDK web funciona sin cambios ni que Expo Go basta. Reown/AppKit EVM es alternativa a evaluar, no equivalencia automática a HTS nativo. Verificar ida y retorno, firma de mensaje, cuenta/red y transacciones NFT en Android/iOS según disponibilidad. Si falla, preservar web funcional y documentar fallback mobile explícito; no ocultar un login simulado.

Claves de agentes: independientes del usuario. Para demo testnet, almacenamiento cifrado del lado servidor con secreto de cifrado separado; limitar acceso a módulo de firma. Para futuro, evaluar KMS/HSM, custodia y cuentas gobernadas. No enviar claves al cliente, al LLM, logs, HCS, Git ni `.env.example`. Nunca pedir seed de usuarios o agentes externos. El modelo de custodia de producción queda pendiente. La creación/fondeo inicial de cuentas debe ser transparente y no contarse como ingreso.

## 9. Integración Hedera y x402

HTS para NFT y activos fungibles; HCS para evidencia de decisiones e ingresos/gastos si el tiempo permite; Hedera Go SDK para operaciones nativas; Mirror Node para lectura; HashScan para enlaces verificables. Parametrizar red y endpoints, separar testnet/mainnet, validar Account/Token/Topic IDs. No desplegar mainnet por defecto. Validar permisos de tokens, asociación de cuentas, fees y recepción. No registrar secretos en la cadena.

x402 es un protocolo de pago HTTP. Un cliente solicita un recurso, recibe 402 con requisitos, firma una autorización de pago compatible, reintenta con el payload y el servidor verifica y liquida mediante facilitador antes de entregar o finalizar la prestación según contrato. El formato exacto de headers y payload se toma de la versión instalada, no de memoria. La investigación documental previa identificó soporte Hedera v2 en TypeScript (`@x402/hedera`) y SDK Go de x402, pero no confirmó implementación nativa Hedera en Go. Por ello se propone un gateway pequeño en TypeScript con el SDK nativo, dejando Go para el negocio.

Prueba obligatoria: confirmar que el paquete existe en versión publicada compatible, que el facilitador elegido anuncia el esquema, red y activo exactos de testnet, que el comprador puede firmar con una cuenta propia y que verify/settle realmente liquidan. Verificar quién paga fees, disponibilidad de HBAR o token testnet, decimales, asociación y requisitos de firma. No asumir que un facilitador EVM soporta Hedera nativo. Usar un facilitador externo probado; construir uno propio solo si es imprescindible. El gateway puede actuar como servidor de pagos entrantes y adaptador de compras salientes, con límites impuestos por Go.

Diseñar protección contra replay, pago doble, reintentos concurrentes y discrepancia de destinatario/precio/activo/red. Correlacionar payment ID con order/job ID. Una solicitud repetida debe devolver el recibo o resultado existente, no volver a cobrar. Definir política de entrega/fallo tras liquidación. No confiar en un header de pago sin validación. La firma de wallet humana y la autorización de pago de un agente son mecanismos distintos.

## 10. Modelo de datos inicial (propuesto)

| Entidad | Propósito |
|---|---|
| users, wallet_identities, sessions, auth_challenges | Perfil, identidad por red/cuenta y autenticación |
| organizations, memberships | Organización y autorización de propietarios |
| agents, agent_accounts, agent_policies | Configuración, cuenta pública, permisos y estado |
| agent_jobs, agent_decisions | Trabajo, resultado, motivo auditable y ciclo de ejecución |
| service_offers, service_orders | Catálogo y prestación vendida a una contraparte |
| nft_collections, nft_items, nft_orders | Colección, token/serial, inventario, reserva y entrega |
| races, race_entries, race_results | Snapshot del proveedor, participantes y resultados |
| race_predictions | Actividad de simulación gratuita, sin valor monetario |
| payments, chain_transactions | Identidad del pago, estado, activo y evidencia on-chain |
| ledger_entries | Ingreso/gasto/capital/fee por agente, periodo y moneda |
| audit_events, outbox_events | Auditoría y entrega durable de cambios |

Diseñar migraciones con claves foráneas, restricciones únicas, timestamps UTC e índices por propietario/estado. No almacenar claves privadas en entidades públicas ni serializarlas. Usar unicidad para red + account ID, token ID + serial, provider + race ID, transaction ID + network e idempotency key dentro del ámbito correspondiente. El esquema final se define junto con los casos de uso, no crear tablas inútiles por adelantado.

## 11. API preliminar

Rutas ilustrativas, no contrato definitivo. Versionar `/api/v1`. OpenAPI describe autenticación, esquemas, errores, paginación e idempotencia. No implementar todas de golpe.

```text
POST /auth/challenge
POST /auth/verify
POST /auth/refresh
POST /auth/logout
GET  /me
GET  /dashboard
GET  /agents
POST /agents
GET  /agents/{id}
PATCH /agents/{id}/policy
POST /agents/{id}/pause
POST /agents/{id}/resume
GET  /agents/{id}/financials
GET  /agents/{id}/activity
GET  /marketplace/collections
GET  /marketplace/nfts/{id}
POST /marketplace/orders
GET  /marketplace/orders/{id}
GET  /me/nfts
GET  /races
GET  /races/{id}
GET  /races/{id}/results
POST /races/{id}/predictions       # simulación gratuita
GET  /me/racing-activity
GET  /services
POST /services/{id}/orders        # proteger con x402 cuando corresponda
GET  /services/orders/{id}
GET  /ledger
GET  /transactions/{id}
GET  /events                      # SSE/WebSocket según implementación
```

Los endpoints de asociación de agentes externos deben exigir prueba de control; definirlos después de elegir identidad. Las rutas públicas no exponen información privada. Documentar ejemplos curl, formato de pago, testnet y activos, credenciales de prueba no sensibles y errores recuperables. Validar input, rate-limit, timeouts y tamaño de requests. Evitar SSRF en URLs de proveedores configurables. No incluir endpoints administrativos públicos.

## 12. Experiencia móvil: centro de operaciones

Barra inferior propuesta de cinco tabs: **Home | Agents | Market | Activity | Profile**. Market agrupa NFT y carreras; Treasury es accesible desde Home y Profile. No saturar la tab bar. La UI debe mostrar estados loading, empty, error, pending, disconnected y success; no hardcodear balances como si fueran reales.

| # | Vista | Contenido y acciones principales |
|---|---|---|
| 01 | Welcome | Presentación, acceso mediante wallet, aviso testnet |
| 02 | Connect Wallet | Selección, conexión, firma y recuperación de error |
| 03 | Onboarding | Nombre de organización, configuración inicial |
| 04 | Home / Dashboard | Balance por activo, ingresos, gastos, neto, agentes activos, alertas, actividad reciente, accesos rápidos |
| 05 | My Agents | Listado con identidad, rol, saldo y estado |
| 06 | Create Agent | Personaje/rol, presupuesto, permisos y confirmación |
| 07 | Agent Detail | Cuenta Hedera, tareas, estado, acciones de pausa/reanudación |
| 08 | Agent Configuration | Límites, permisos, proveedores y autonomía |
| 09 | Agent Financials | Ingresos/gastos/beneficio, periodo, transacciones |
| 10 | Agent Logs | Decisiones resumidas, trabajos y evidencia |
| 11 | Marketplace | Categorías NFT, carreras y servicios |
| 12 | NFT Collection | Catálogo y disponibilidad |
| 13 | NFT Detail | Metadata, precio, propiedad y flujo de compra |
| 14 | Horse Racing | Listado, calendario y estado |
| 15 | Race Detail | Participantes, información del proveedor y predicción simulada gratuita |
| 16 | Race Results | Resultado oficial/provisional y actividad simulada |
| 17 | Activity | Historial financiero y de operaciones, filtros |
| 18 | Transaction Detail | Activo, importe, estado, contraparte, HashScan |
| 19 | Profile | Cuenta, organización y accesos |
| 20 | Treasury | Saldos, fondos y movimientos autorizados |
| 21 | My NFTs | Coleccionables adquiridos |
| 22 | Settings | Seguridad, red, preferencias, logout |

Estas 22 vistas funcionales no exigen 22 rutas; usar subpestañas, sheets o modales apropiadamente. Acceso: Welcome → wallet → onboarding si es nuevo → Home. Usuario recurrente con sesión válida va a Home. Flujos principales: Home → Agents → Create → Detail → Financials/Logs; Market → NFT → confirmación → recibo; Market → carreras → resultados; Activity → detalle. No bloquear toda navegación si falla la lectura de una métrica.

## 13. Experiencia web: marketplace abierto

Navbar pública propuesta: **Home | NFT Marketplace | Horse Racing | Developers | Connect Wallet**. Tras login, el botón wallet abre menú My Dashboard, My Agents, My NFTs, My Racing Activity, Transaction History, Profile y Disconnect. Agregar Services como sección visible si el servicio de pago se implementa; puede comenzar en Home/Developers. En pantallas pequeñas usar navegación responsive con acceso claro a cuenta y categorías.

| # | Vista | Acceso / función |
|---|---|---|
| 01 | Landing | Pública: explicar Gangstapp, servicios y acceso para agentes |
| 02 | Connect Wallet | Pública: conexión y firma |
| 03 | NFT Marketplace | Pública: catálogo |
| 04 | NFT Detail | Pública: ficha, precio y estado |
| 05 | Purchase Confirmation | Autenticada: resumen, firma, estado y recibo |
| 06 | Horse Racing | Pública: carreras |
| 07 | Race Detail | Pública: participantes y datos; sesión para actividad personal |
| 08 | Race Results | Pública: resultados y fuente |
| 09 | My Dashboard | Autenticada: actividad propia, NFT, agentes asociados |
| 10 | My Agents | Autenticada: agentes propios/asociados |
| 11 | Connect External Agent | Autenticada: asociación mediante prueba de control |
| 12 | External Agent Detail | Autenticada: identidad, permisos y actividad permitida |
| 13 | My NFTs | Autenticada: propiedad |
| 14 | My Racing Activity | Autenticada: predicciones y resultados simulados |
| 15 | Transaction History | Autenticada: operaciones propias |
| 16 | Transaction Detail | Datos públicos on-chain; detalles privados solo autorizados |
| 17 | My Profile | Autenticada: cuenta y sesión |
| 18 | Developers / API Docs | Pública: integración programática, ejemplos y pagos |

Son 18 vistas iniciales, más la presentación del servicio de datos si se implementa como ruta independiente. El visitante puede explorar antes de login; al conectar wallet para comprar debe volver a la intención original. Si entra voluntariamente por login, redirigir a My Dashboard. La web no necesita replicar toda la creación/configuración avanzada de agentes mobile durante la hackathon. La API de agentes debe funcionar sin navegador.

## 14. Expectativa de diseño y marca

No hay diseño visual aprobado. No iniciar una UI final ni fijar paleta/tipografía sin revisar referencias con el equipo. Dirección conceptual propuesta: universo de gánsteres ficticio, elegante, cinematográfico, con personalidades y una colección de arte original coherente; el producto debe transmitir gestión de negocios, no una plantilla genérica de dashboard cripto. Evitar copiar personajes protegidos de películas o marcas existentes, imágenes criminales reales, violencia gráfica o símbolos de organizaciones reales.

- Mobile: centro de mando, información financiera legible y fácil gestión del estado de los agentes.
- Web: marketplace con identidad de marca, presentación de coleccionables y descubrimiento rápido de servicios; área Developers profesional y fácil de integrar.
- Compartir sistema de tokens (color, espacio, tipografía, radios, iconografía) y voz de marca, no necesariamente mismos componentes.
- Separar narrativa de datos financieros; claridad sobre Testnet/Simulation, estado de pagos, costos y permisos. Accesibilidad, contraste, foco teclado, tamaños táctiles, responsive, no depender solo del color.
- No inventar assets definitivos; placeholders etiquetados en desarrollo. Crear ficha de cada personaje (nombre, rol narrativo, descripción, arte, metadata, capacidades reales si es agente). Los NFT y agentes son entidades distintas salvo decisión explícita.
- UI inicialmente en inglés como propuesta para jueces y equipos internacionales; arquitectura preparada para localización. El equipo puede elegir español u otro idioma antes del diseño.

## 15. Validaciones técnicas obligatorias antes de construir todo

### PoC A — Wallet mobile

- [ ] Conectar HashPack desde Expo Development Build con deep link.
- [ ] Obtener cuenta/red y firmar challenge de un solo uso.
- [ ] Verificar firma en Go; rechazar nonce repetido, firma incorrecta y red equivocada.
- [ ] Volver a la app, persistir sesión y desconectar.
- [ ] Probar una operación NFT nativa testnet o documentar limitación.

### PoC B — Racing API

- [ ] Credenciales y términos de uso/redistribución confirmados.
- [ ] Consultar carreras futuras y participantes con IDs estables.
- [ ] Consultar resultado oficial real y medir retraso de actualización.
- [ ] Manejar correcciones, indisponibilidad y carreras canceladas.
- [ ] Fallback histórico etiquetado, sin inventar resultados.

### PoC C — x402/Hedera

- [ ] Confirmar versiones y capacidades reales del SDK/facilitador.
- [ ] Crear dos cuentas testnet distintas para pruebas técnicas.
- [ ] Proteger un endpoint, realizar pago y obtener resultado real.
- [ ] Consultar transacción en HashScan y verificar destinatario/importe/activo.
- [ ] Registrar pago y gasto en Go; reintento sin cobro doble.
- [ ] Probar también compra saliente de un insumo.

Las cuentas propias de PoC NO cuentan como contrapartes externas para el premio. Cada PoC debe tener README, comandos reproducibles, resultados, evidencia y problemas pendientes. Una integración documentada no equivale a una integración validada.

## 16. Plan de implementación y definición de terminado

1. **Bootstrap:** inspeccionar repo, inicializar monorepo, Go module, Next.js, Expo, PostgreSQL, migraciones, env example, comandos dev y CI. Health endpoint y conexión DB; no crear 40 pantallas.
2. **Reducir riesgos:** ejecutar PoC A/B/C de forma independiente; priorizar x402 y cuenta propia de agente por el track. Documentar decisiones y alternativas.
3. **Vertical slice económico:** autenticación web, organización, un agente, una cuenta Hedera, un servicio de pago, compra de insumo, ledger, HashScan y estado de trabajo. Test de extremo a extremo. Este es el núcleo del MVP.
4. **Marketplace:** colección HTS, catálogo, compra y entrega verificada; carreras/resultados y simulación gratuita. Web pública y documentación para terceros. Si una fuente externa falla, degradar con transparencia sin detener el servicio principal.
5. **Mobile:** login validado, dashboard, lista/detalle de agentes, historial, marketplace y perfil. Consumir misma API; reflejar operaciones iniciadas por terceros. Incorporar configuración avanzada solo si hay tiempo.
6. **Autonomía:** worker con políticas, pausa, pago saliente, IA para decisión real, registro y reconciliación. Completar HCS y directorio/identidad si son viables.
7. **Entrega:** captar un comprador independiente, registrar su pago por trabajo real, demostrar gasto por insumo, preparar README, demo pública y video <= 5 min. Si se buscan sponsors opcionales, completar sus requisitos separados.

Criterios mínimos: el agente tiene cuenta propia y realiza ciclo ganar/gastar verificable; ledger distingue ingresos, gastos y funding; web pública utilizable y API documentada; mobile refleja los mismos resultados; autenticación y permisos probados; no secretos en Git; repo reproducible; demo no depende de datos hardcoded que pretendan ser reales. Las 40 vistas son inventario de producto, no compromiso de implementación total durante la hackathon.

## 17. Seguridad, calidad y operación

Validación y autorización server-side; claves protegidas; logs estructurados sin secretos; aislamiento por organización; TLS en despliegue; rate limiting; CORS restringido; protección de sesiones y expiración de challenges; deduplicación de webhooks/eventos; reintentos con backoff y límites; context cancellation y timeout en Go; reconciliación de operaciones pendientes; no ejecutar instrucciones del LLM o datos externos sin control. No enviar transacciones mainnet, desplegar contratos con valor real ni usar credenciales reales sin autorización expresa. Testnet siempre visible.

Tests: Go unitarios para ledger/policies/auth, integración PostgreSQL, adaptadores con fixtures explícitos, tests negativos de firmas y autorización, concurrencia de órdenes, idempotencia de pago, fallos parciales de entrega, estados de resultados y sincronización cross-client. Prueba E2E real testnet aparte de mocks. CI con lint, format, build, tests y detección de secretos. Proponer métricas de jobs, latencia, errores, costos y reconciliación. Infra local con Docker Compose; proveedor cloud, dominio y presupuesto de despliegue pendientes.

## 18. Guion de demo y evidencias

Propuesta para video de máximo cinco minutos: presentar problema y negocio; mostrar agente con cuenta propia y presupuesto; un equipo externo descubre API/marketplace y compra un trabajo; mostrar entrega, transacción y cobro; agente paga inferencia/datos a proveedor y muestra decisión/guardrail; dashboard mobile y web muestran los mismos resultados; abrir ledger y HashScan, explicar beneficio y costos, terminar con arquitectura y repo. No simular una contraparte externa propia ni ocultar subsidios. Guardar IDs de transacción, fechas y comprobantes anonimizados de contrapartes. Si HCS se integra, enlazar topic/mensajes. Para cualquier integración fallida indicar claramente su estado en README y demo.

## 19. Fuentes y referencias

Bases originales aportadas al proyecto: `hedera.md`, `ens.md`, `ParticleCS.md`, `tachi.md`, `unisawp.md` (nombre original del archivo), `agentic-markets-finalist.md`. Son la fuente de requisitos y premios reproducidos aquí; verificar cambios en las bases oficiales antes de presentar. Si están disponibles, conservar copias bajo `docs/hackathon/` sin modificar su contenido. Este CLAUDE.md ya contiene el contexto necesario para empezar aunque no se hayan copiado esos archivos.

Referencias de investigación previa (candidatas a comprobar en cada PoC; no equivalen a tests ejecutados):

- Hedera WalletConnect: https://github.com/hashgraph/hedera-wallet-connect
- HashPack: https://docs.hashpack.app/dapp-developers/walletconnect
- Reown React Native: https://github.com/reown-com/react-native-examples
- MetaMask Embedded Wallets Hedera: https://docs.metamask.com/embedded-wallets/connect-blockchain/evm/hedera/react-native/
- Hedera SDK Go: https://github.com/hiero-ledger/hiero-sdk-go
- x402: https://github.com/x402-foundation/x402 (revisar SDK Go v2 y paquete Hedera en la versión vigente)
- Hedera x402 inference PoC: https://github.com/hedera-dev/x402-inference-pay-per-request-poc
- The Racing API: https://www.theracingapi.com/ y https://api.theracingapi.com/documentation
- Alternativas carreras: https://apihorseracing.com/ y https://horseracingapi.org/
- Uniswap feedback (solo si aplica): https://developers.uniswap.org/hackathon-feedback

## 20. Instrucciones directas para Claude Code

Actúa como colaborador de ingeniería de Gangstapp. El equipo quiere entender el sistema, no solo generar código con IA. Explica decisiones y tradeoffs en lenguaje claro, documenta comandos y evita complejidad innecesaria. Antes de actuar, inspecciona archivos existentes y estado Git; no sobrescribas trabajo ni hagas commits/push/despliegues sin que se soliciten. No presupongas que el repositorio está vacío. Mantén este documento como contexto y registra decisiones nuevas en ADRs; no conviertas una propuesta en decisión confirmada sin evidencia.

Primera tarea: devolver un plan breve de bootstrap y empezar a implementarlo en cambios pequeños verificables. Prioriza infraestructura local y tres PoC, con x402 como riesgo crítico. Si faltan credenciales, crea `.env.example` con nombres descriptivos, usa fixtures explícitos para tests y documenta el paso manual pendiente; no inventes credenciales ni reportes éxito. Si una librería no soporta un flujo, explica qué comprobaste y ofrece una alternativa antes de reescribir el stack. No hacer diseño visual final todavía. No añadir sponsors opcionales hasta que funcione el núcleo económico. No implementar funcionalidades financieras reales de carreras.

Al terminar cada fase: lista archivos modificados, comandos ejecutados, pruebas y resultados reales, decisiones tomadas, limitaciones y próximos pasos. Distingue lo implementado de lo planeado. No uses datos falsos para pasar una demo como funcional. Mantén el backend Go modular y el contrato de API compartido. Si existen decisiones de producto esenciales todavía abiertas (personajes, precio, permisos, política económica, hosting), adopta defaults reversibles para pruebas y marca la decisión pendiente; pide aprobación cuando afecte dinero real, custodia, seguridad o alcance irreversible.

**Éxito de Gangstapp:** no se mide por cantidad de pantallas, sino por una economía autónoma funcional, verificable, accesible a otros equipos y preparada para evolucionar después de la hackathon.
