# PROJECT TARTARUS — Dark Pool Matching Engine Simulator

> *"Aut viam inveniam aut faciam."*
> — Attributed to Hannibal Barca

---

## What This Is

TARTARUS is a private **dark pool** financial exchange simulator — a full-stack, real-time trading terminal with a C++ matching engine backend and a Next.js frontend rendered at 60fps using HTML5 Canvas.

In the real world, dark pools are private exchanges used by institutional investors to execute massive block trades away from public markets, avoiding price impact. This project simulates the core infrastructure of one.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                  TARTARUS SYSTEM                    │
│                                                     │
│  ┌──────────────────────────┐                       │
│  │   C++ Matching Engine    │  ← Boost.Beast / ASIO │
│  │   (backend/)             │                       │
│  │                          │                       │
│  │  ┌────────────────────┐  │                       │
│  │  │ Limit Order Book   │  │  BTreeMap-equivalent  │
│  │  │ (BID/ASK levels)   │  │  O(log n) insertion   │
│  │  └────────────────────┘  │                       │
│  │  ┌────────────────────┐  │                       │
│  │  │ GBM Simulator      │  │  Geometric Brownian   │
│  │  │ + Trading Bots     │  │  Motion price walks   │
│  │  └────────────────────┘  │                       │
│  │  ┌────────────────────┐  │                       │
│  │  │ Binary Protocol    │  │  Custom wire format   │
│  │  │ Encoder (encoder   │  │  ALL big-endian       │
│  │  │ .hpp)              │  │  NO JSON on wire      │
│  │  └────────────────────┘  │                       │
│  │                          │                       │
│  │  WebSocket :8080/ws      │  Binary frames        │
│  │  REST API  :8080/api     │  JSON (orders only)   │
│  └──────────────────────────┘                       │
│              │ binary frames                        │
│              ▼                                      │
│  ┌──────────────────────────┐                       │
│  │   Next.js Terminal       │  ← localhost:3000     │
│  │   (frontend/)            │                       │
│  │                          │                       │
│  │  useMarketSocket ──────► │  ArrayBuffer decoder  │
│  │  (lib/protocol.ts)       │  matches encoder.hpp  │
│  │                          │                       │
│  │  Canvas renderers (RAF)  │  60fps, no DOM        │
│  │  ├─ Order Book           │  BTreeMap bids/asks   │
│  │  ├─ Candlestick Chart    │  5s OHLCV candles     │
│  │  ├─ Trade Feed           │  scrolling tape       │
│  │  ├─ Depth Chart          │  cumulative bid/ask   │
│  │  └─ Order Entry          │  REST POST /orders    │
│  └──────────────────────────┘                       │
└─────────────────────────────────────────────────────┘
```

---

## Binary Protocol

All WebSocket frames are raw binary — **no JSON on the wire**. Big-endian byte order throughout.

| Type   | ID   | Size     | Layout |
|--------|------|----------|--------|
| Trade  | 0x01 | 48 bytes | `[type:1][sym:6][buy_id:8][sell_id:8][price:8][qty:8][ts:8][side:1]` |
| LOB Update | 0x02 | 36 bytes | `[type:1][sym:6][side:1][price:8][qty:8][count:4][ts:8]` |
| Ticker | 0x03 | 39 bytes | `[type:1][sym:6][price:8][bid:8][ask:8][ts:8]` |
| Snapshot | 0x04 | variable | `[type:1][sym:6][bid_n:2][ask_n:2] + N×[side:1][price:8][qty:8]` |
| Heartbeat | 0x05 | 25 bytes | `[type:1][ts:8][ops:8][trades:8]` |

> **Prices are in cents.** $142.57 → `14257` on the wire. The frontend divides by 100 for display.

---

## Simulated Symbols

`NVDA · AAPL · TSLA · BTC · ETH · SPX`

Each runs an independent limit order book with:
- **Geometric Brownian Motion** price drift (σ, μ configurable in `gbm.hpp`)
- **Market maker bots** posting passive limit orders at the spread
- **Momentum bots** chasing price moves with market orders
- **Noise traders** posting random orders to add realistic volume

---

## Prerequisites

### Backend

| Dependency | Version | Install |
|------------|---------|---------|
| C++ compiler | GCC ≥ 12 or Clang ≥ 15 | `apt install g++` |
| CMake | ≥ 3.18 | `apt install cmake` |
| Boost | ≥ 1.83 | `apt install libboost-all-dev` |
| nlohmann/json | any | `apt install nlohmann-json3-dev` |

**On macOS (Homebrew):**
```bash
brew install boost nlohmann-json cmake
```

**On Ubuntu/Debian:**
```bash
sudo apt update
sudo apt install g++ cmake libboost-all-dev nlohmann-json3-dev
```

### Frontend

| Dependency | Version |
|------------|---------|
| Node.js | ≥ 18 |
| npm | ≥ 9 |

---

## Running

### 1 — Build & start the C++ engine

```bash
cd backend

# Option A: use the build script
chmod +x build.sh
./build.sh

# Option B: CMake manually
mkdir -p build && cd build
cmake .. -DCMAKE_BUILD_TYPE=Release
make -j$(nproc)
cd ..

# Run the engine (WebSocket on :8080)
./build/tartarus
# or: ./tartarus_engine (depending on CMakeLists target name)
```

Expected output:
```
╔══════════════════════════════════════════╗
║      PROJECT TARTARUS — C++ ENGINE       ║
║    Dark Pool Matching Engine v1.0        ║
╚══════════════════════════════════════════╝

[INFO] Listening on 0.0.0.0:8080
[INFO] WebSocket endpoint: ws://localhost:8080/ws
[INFO] REST API endpoint:  http://localhost:8080/api
[INFO] Simulation started — 6 symbols active
```

### 2 — Install & start the Next.js frontend

```bash
cd frontend

# Install dependencies
npm install

# Development server (hot reload, connects to :8080)
npm run dev
```

Open **http://localhost:3000** in your browser.

For a production build:
```bash
npm run build
npm start
```

### 3 — Both together (quick start)

```bash
# Terminal 1
cd backend && ./build.sh && ./build/tartarus

# Terminal 2
cd frontend && npm install && npm run dev
```

---

## File Structure

```
tartarus/
├── backend/                    # C++ matching engine (DONE)
│   ├── CMakeLists.txt
│   ├── build.sh
│   ├── main.cpp                # Entry point, simulation loop
│   ├── types.hpp               # Order, Trade, Side, SymbolBytes
│   ├── level.hpp               # PriceLevel linked list
│   ├── book.hpp                # LimitOrderBook (std::map)
│   ├── matching.hpp            # Price-time priority matching
│   ├── gbm.hpp                 # Geometric Brownian Motion
│   ├── bots.hpp                # Synthetic market participants
│   ├── market.hpp              # Multi-symbol market manager
│   ├── encoder.hpp             # Binary frame encoder
│   ├── server.hpp              # Boost.Beast WS + REST server
│   └── metrics.hpp             # Orders/sec, latency counters
│
└── frontend/                   # Next.js terminal (DONE)
    ├── package.json
    ├── next.config.js
    ├── tailwind.config.js
    ├── tsconfig.json
    ├── postcss.config.js
    └── src/
        ├── types/
        │   └── market.ts       # All TypeScript types
        ├── lib/
        │   ├── constants.ts    # SYMBOLS, frame IDs, config
        │   ├── utils.ts        # formatPrice, formatQty, etc.
        │   ├── protocol.ts     # Binary frame decoder ← mirrors encoder.hpp
        │   └── orderbook.ts    # OrderBook Map<price,level>
        ├── hooks/
        │   ├── useMarketSocket.ts   # WS connection, auto-reconnect
        │   ├── useOrderBook.ts      # LOB state from frames
        │   ├── useTradeHistory.ts   # Circular buffer of trades
        │   └── useThrottle.ts       # requestAnimationFrame loop
        ├── components/
        │   ├── Terminal/
        │   │   ├── index.tsx        # Main layout orchestrator
        │   │   ├── Header.tsx       # Logo, ticker strip, symbol tabs
        │   │   └── StatusBar.tsx    # Latency, ops/sec, clock
        │   ├── OrderBook/
        │   │   ├── index.tsx        # Canvas wrapper
        │   │   └── renderer.ts      # Canvas 2D drawing (no React)
        │   ├── Chart/
        │   │   ├── index.tsx        # Canvas wrapper
        │   │   ├── CandleRenderer.ts# OHLCV canvas renderer
        │   │   └── useChartData.ts  # Builds candles from ticker frames
        │   ├── TradeFeed/
        │   │   ├── index.tsx
        │   │   └── renderer.ts      # Scrolling trade tape
        │   ├── DepthChart/
        │   │   ├── index.tsx
        │   │   └── renderer.ts      # Cumulative bid/ask area chart
        │   ├── OrderEntry/
        │   │   └── index.tsx        # Order form (REST POST)
        │   └── Metrics/
        │       └── index.tsx        # Engine stats panel
        └── app/
            ├── globals.css          # Design tokens, CSS variables
            ├── layout.tsx           # Root HTML layout
            ├── page.tsx             # Renders <Terminal />
            └── api/
                └── orders/
                    └── route.ts     # Proxies orders to C++ REST
```

---

## Performance Targets

| Metric | Target | How |
|--------|--------|-----|
| Matching throughput | 100K+ orders/sec | C++ `std::map`, zero allocation hot path |
| WebSocket latency | < 10ms | Boost.Asio strand, no locking on send |
| UI frame rate | 60fps | Canvas RAF loop, no React re-renders in hot path |
| Binary frame size | 25–48 bytes | Custom protocol, zero JSON overhead |

---

## Design System

The UI uses a **Roman Dark Pool** aesthetic:

| Token | Value | Use |
|-------|-------|-----|
| `--color-void` | `#050508` | Page background |
| `--color-gold` | `#c8960c` | Primary accent, prices |
| `--color-bid-bright` | `#2ecc71` | Buy side |
| `--color-ask-bright` | `#e74c3c` | Sell side |
| `--font-display` | Playfair Display | TARTARUS logo |
| `--font-mono` | JetBrains Mono | Prices, numbers |
| `--font-label` | Cormorant Garamond | Panel headers |

---

## Common Issues

| Problem | Fix |
|---------|-----|
| `boost/beast` not found | Install `libboost-all-dev` or set `BOOST_ROOT` in CMake |
| CORS error in browser | The C++ server includes CORS headers — check `server.hpp` |
| WebSocket shows "OFFLINE" | Make sure engine is running on `:8080` before opening the browser |
| Canvas blank | Open DevTools → check console for WS errors |
| `ws.binaryType` error | Never happens — already set in `useMarketSocket.ts` |
| Prices look 100x too high | You're looking at cents — the frontend divides by 100 for display |
| `next build` TypeScript error | Run `npm install` first; check Node.js ≥ 18 |

---

## What "Dark Pool" Means

Dark pools are private trading venues where large institutional orders are matched **without pre-trade transparency** — no public order book, no price impact from showing your hand. Goldman Sachs' Sigma X, Morgan Stanley's MS Pool, and similar venues collectively handle ~35% of all US equity volume daily. TARTARUS simulates this infrastructure in miniature, with all the mechanical complexity (order matching, price discovery, quote fading) running synthetically.
