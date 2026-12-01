import type { StockInfo } from "./types";

type Row = [
  symbol: string,
  name: string,
  sector: string,
  opts?: {
    yahoo?: string;
    bse?: string;
    nifty?: boolean;
    scan?: boolean;
    low?: boolean;
    aliases?: string[];
  },
];

const ROWS: Row[] = [
  ["RELIANCE", "Reliance Industries", "Energy", { bse: "500325", nifty: true, scan: true, aliases: ["ril"] }],
  ["TCS", "Tata Consultancy Services", "IT", { bse: "532540", nifty: true, scan: true }],
  ["HDFCBANK", "HDFC Bank", "Banking", { bse: "500180", nifty: true, scan: true, aliases: ["hdfc"] }],
  ["BHARTIARTL", "Bharti Airtel", "Telecom", { nifty: true, scan: true, aliases: ["airtel"] }],
  ["ICICIBANK", "ICICI Bank", "Banking", { nifty: true, scan: true }],
  ["INFY", "Infosys", "IT", { bse: "500209", nifty: true, scan: true, aliases: ["infosys"] }],
  ["SBIN", "State Bank of India", "Banking", { bse: "500112", nifty: true, scan: true, aliases: ["sbi"] }],
  ["HINDUNILVR", "Hindustan Unilever", "FMCG", { nifty: true, aliases: ["hul"] }],
  ["ITC", "ITC", "FMCG", { bse: "500875", nifty: true, scan: true }],
  ["LT", "Larsen & Toubro", "Engineering", { nifty: true, scan: true, aliases: ["l&t"] }],
  ["BAJFINANCE", "Bajaj Finance", "NBFC", { nifty: true, scan: true }],
  ["HCLTECH", "HCL Technologies", "IT", { nifty: true }],
  ["SUNPHARMA", "Sun Pharmaceutical", "Pharma", { nifty: true }],
  ["MARUTI", "Maruti Suzuki", "Auto", { nifty: true, scan: true }],
  ["KOTAKBANK", "Kotak Mahindra Bank", "Banking", { nifty: true }],
  ["M&M", "Mahindra & Mahindra", "Auto", { yahoo: "M&M.NS", nifty: true, scan: true, aliases: ["mahindra"] }],
  ["AXISBANK", "Axis Bank", "Banking", { nifty: true, scan: true }],
  ["ULTRACEMCO", "UltraTech Cement", "Cement", { nifty: true }],
  ["NTPC", "NTPC", "Power", { nifty: true }],
  ["BAJAJFINSV", "Bajaj Finserv", "Financials", { nifty: true }],
  ["TITAN", "Titan Company", "Consumer", { nifty: true }],
  ["WIPRO", "Wipro", "IT", { nifty: true }],
  ["POWERGRID", "Power Grid Corporation", "Power", { nifty: true }],
  ["ADANIPORTS", "Adani Ports", "Infrastructure", { nifty: true }],
  ["ONGC", "Oil & Natural Gas Corp", "Energy", { nifty: true }],
  ["COALINDIA", "Coal India", "Mining", { nifty: true }],
  ["TATASTEEL", "Tata Steel", "Metals", { nifty: true, scan: true }],
  ["NESTLEIND", "Nestle India", "FMCG", { nifty: true }],
  ["JSWSTEEL", "JSW Steel", "Metals", { nifty: true }],
  ["ASIANPAINT", "Asian Paints", "Consumer", { nifty: true }],
  ["ADANIENT", "Adani Enterprises", "Conglomerate", { nifty: true }],
  ["BEL", "Bharat Electronics", "Defence", { nifty: true, scan: true }],
  ["TRENT", "Trent", "Retail", { nifty: true }],
  ["HINDALCO", "Hindalco Industries", "Metals", { nifty: true }],
  ["TATAMOTORS", "Tata Motors", "Auto", { bse: "500570", nifty: true, scan: true }],
  ["GRASIM", "Grasim Industries", "Cement", { nifty: true }],
  ["EICHERMOT", "Eicher Motors", "Auto", { nifty: true }],
  ["CIPLA", "Cipla", "Pharma", { nifty: true }],
  ["DRREDDY", "Dr. Reddy's Laboratories", "Pharma", { nifty: true }],
  ["APOLLOHOSP", "Apollo Hospitals", "Healthcare", { nifty: true }],
  ["TATACONSUM", "Tata Consumer Products", "FMCG", { nifty: true }],
  ["TECHM", "Tech Mahindra", "IT", { nifty: true }],
  ["HDFCLIFE", "HDFC Life Insurance", "Insurance", { nifty: true }],
  ["SBILIFE", "SBI Life Insurance", "Insurance", { nifty: true }],
  ["BRITANNIA", "Britannia Industries", "FMCG", { nifty: true }],
  ["HEROMOTOCO", "Hero MotoCorp", "Auto", { nifty: true }],
  ["INDUSINDBK", "IndusInd Bank", "Banking", { nifty: true }],
  ["SHRIRAMFIN", "Shriram Finance", "NBFC", { nifty: true }],
  ["JIOFIN", "Jio Financial Services", "Financials", { nifty: true, scan: true }],
  ["BAJAJ-AUTO", "Bajaj Auto", "Auto", { yahoo: "BAJAJ-AUTO.NS", nifty: true }],
  ["DIVISLAB", "Divi's Laboratories", "Pharma", { nifty: true }],
  ["TVSMOTOR", "TVS Motor Company", "Auto", { scan: true }],
  ["HAL", "Hindustan Aeronautics", "Defence", { scan: true }],
  ["DLF", "DLF", "Realty", {}],
  ["IRFC", "Indian Railway Finance", "Financials", { scan: true, low: true }],
  ["PFC", "Power Finance Corporation", "Financials", {}],
  ["RECLTD", "REC Limited", "Financials", {}],
  ["VBL", "Varun Beverages", "FMCG", {}],
  ["LTIM", "LTIMindtree", "IT", {}],
  ["PERSISTENT", "Persistent Systems", "IT", {}],
  ["POLYCAB", "Polycab India", "Capital Goods", {}],
  ["CHOLAFIN", "Cholamandalam Investment", "NBFC", {}],
  ["IOC", "Indian Oil Corporation", "Energy", { low: true }],
  ["BPCL", "Bharat Petroleum", "Energy", {}],
  ["HINDPETRO", "Hindustan Petroleum", "Energy", {}],
  ["VEDL", "Vedanta", "Metals", { scan: true }],
  ["HINDZINC", "Hindustan Zinc", "Metals", {}],
  ["SAIL", "Steel Authority of India", "Metals", { low: true, scan: true }],
  ["NMDC", "NMDC", "Mining", { low: true }],
  ["NATIONALUM", "National Aluminium", "Metals", { low: true, scan: true }],
  ["YESBANK", "Yes Bank", "Banking", { low: true, scan: true, aliases: ["yes"] }],
  ["IDEA", "Vodafone Idea", "Telecom", { low: true, scan: true, aliases: ["vodafone", "vi"] }],
  ["SUZLON", "Suzlon Energy", "Capital Goods", { low: true, scan: true }],
  ["JPPOWER", "Jaiprakash Power", "Power", { low: true }],
  ["SOUTHBANK", "South Indian Bank", "Banking", { low: true }],
  ["UCOBANK", "UCO Bank", "Banking", { low: true }],
  ["CENTRALBK", "Central Bank of India", "Banking", { low: true }],
  ["IOB", "Indian Overseas Bank", "Banking", { low: true }],
  ["BANKBARODA", "Bank of Baroda", "Banking", { scan: true }],
  ["PNB", "Punjab National Bank", "Banking", { low: true, scan: true }],
  ["IDFCFIRSTB", "IDFC First Bank", "Banking", { low: true, scan: true }],
  ["CANBK", "Canara Bank", "Banking", { scan: true }],
  ["UNIONBANK", "Union Bank of India", "Banking", { low: true }],
  ["NHPC", "NHPC", "Power", { low: true }],
  ["HUDCO", "HUDCO", "Financials", { low: true }],
  ["GMRINFRA", "GMR Airports", "Infrastructure", { yahoo: "GMRAIRPORT.NS", low: true, aliases: ["gmr", "gmrairport"] }],
  ["FEDERALBNK", "Federal Bank", "Banking", {}],
  ["BANDHANBNK", "Bandhan Bank", "Banking", { low: true }],
  ["ZOMATO", "Eternal (Zomato)", "Consumer", { yahoo: "ETERNAL.NS", aliases: ["eternal", "zomato"], scan: true }],
  ["PAYTM", "One97 Communications", "Fintech", { yahoo: "PAYTM.NS", aliases: ["one97"] }],
  ["IRCTC", "IRCTC", "Consumer", {}],
  ["INDIGO", "InterGlobe Aviation", "Aviation", { yahoo: "INDIGO.NS", aliases: ["indigo"] }],
  ["ADANIGREEN", "Adani Green Energy", "Power", {}],
  ["TATAPOWER", "Tata Power", "Power", { scan: true }],
  ["ASHOKLEY", "Ashok Leyland", "Auto", { low: true, scan: true }],
];

export const UNIVERSE: StockInfo[] = ROWS.map(([symbol, name, sector, opts]) => ({
  symbol,
  name,
  sector,
  yahoo: opts?.yahoo ?? `${symbol}.NS`,
  bse: opts?.bse,
  nifty: Boolean(opts?.nifty),
  scan: Boolean(opts?.scan),
  lowPrice: Boolean(opts?.low),
  aliases: opts?.aliases ?? [],
}));

export const BY_SYMBOL = new Map(UNIVERSE.map((s) => [s.symbol, s]));

export function findStock(query: string): StockInfo | undefined {
  const q = query.trim().toUpperCase();
  if (!q) return undefined;
  const exact = BY_SYMBOL.get(q);
  if (exact) return exact;
  const stripped = q.replace(/\.NS$|\.BO$/i, "");
  if (BY_SYMBOL.has(stripped)) return BY_SYMBOL.get(stripped);
  return UNIVERSE.find(
    (s) =>
      s.yahoo.toUpperCase() === q ||
      s.yahoo.toUpperCase() === `${q}.NS` ||
      s.bse === q ||
      s.aliases.some((a) => a.toUpperCase() === q),
  );
}

export function searchStocks(query: string, limit = 12): StockInfo[] {
  const q = query.trim().toLowerCase();
  if (!q) return UNIVERSE.filter((s) => s.nifty || s.scan).slice(0, limit);
  const scored = UNIVERSE.map((s) => {
    const hay = [s.symbol, s.name, s.yahoo, s.bse ?? "", s.sector, ...s.aliases]
      .join(" ")
      .toLowerCase();
    let score = 0;
    if (s.symbol.toLowerCase() === q) score += 100;
    else if (s.symbol.toLowerCase().startsWith(q)) score += 80;
    else if (s.name.toLowerCase().startsWith(q)) score += 60;
    else if (hay.includes(q)) score += 30;
    if (s.bse === query.trim()) score += 90;
    return { s, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.s.symbol.localeCompare(b.s.symbol));
  return scored.slice(0, limit).map((x) => x.s);
}

export function peersOf(symbol: string, n = 6): StockInfo[] {
  const s = BY_SYMBOL.get(symbol);
  if (!s) return [];
  return UNIVERSE.filter((x) => x.sector === s.sector && x.symbol !== symbol).slice(0, n);
}

export function unknownStock(symbol: string): StockInfo {
  const clean = symbol.trim().toUpperCase().replace(/\.NS$|\.BO$/, "");
  return {
    symbol: clean,
    name: clean,
    yahoo: `${clean}.NS`,
    sector: "Unknown",
    nifty: false,
    scan: false,
    lowPrice: false,
    aliases: [],
  };
}

export const SCAN_SYMBOLS = UNIVERSE.filter((s) => s.scan).map((s) => s.symbol);
export const NIFTY_SYMBOLS = UNIVERSE.filter((s) => s.nifty).map((s) => s.symbol);
export const LOW_SYMBOLS = UNIVERSE.filter((s) => s.lowPrice).map((s) => s.symbol);

export const INDEX_YAHOO = {
  nifty: "^NSEI",
  banknifty: "^NSEBANK",
  finnifty: "NIFTY_FIN_SERVICE.NS",
  vix: "^INDIAVIX",
} as const;
