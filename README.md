# AARTHA

Indian NSE/BSE intraday intelligence terminal. Structure, models, and risk — not a buy/sell signal machine.

Tape is **delayed** (Yahoo Finance) or labelled **DEMO**. It is never presented as live. When models disagree, AARTHA withholds a trade instead of forcing one. Leverage figures are theoretical; confirm margin with your broker.

## Run

```bash
npm install
npm run dev
```

Open the app, search a symbol (for example RELIANCE or TCS), and read the analysis desk: chart, eleven model votes, entry / targets / stop, and the margin calculator.

## Stack

TanStack Start, React, Tailwind, Zustand (settings, watchlist, and journal stay in the browser).

Not investment advice.
