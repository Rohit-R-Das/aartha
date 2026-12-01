import type { LucideIcon } from "lucide-react";
import {
  Activity,
  BookOpen,
  Brain,
  Calculator,
  CandlestickChart,
  Compass,
  Gauge,
  LayoutDashboard,
  LineChart,
  ListChecks,
  Scale,
  Search,
  Settings,
  Sparkles,
  Target,
  Wallet,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/search", label: "Search", icon: Search },
  { to: "/market", label: "Market", icon: Gauge },
  { to: "/opportunities", label: "Opportunities", icon: Sparkles },
  { to: "/watchlist", label: "Watchlist", icon: ListChecks },
  { to: "/breakouts", label: "Breakouts", icon: Target },
  { to: "/momentum", label: "Momentum", icon: Activity },
  { to: "/low-price", label: "Low Price Stocks", icon: Wallet },
  { to: "/analyse/RELIANCE", label: "AI Analysis", icon: Brain },
  { to: "/models", label: "Quant Models", icon: Compass },
  { to: "/margin", label: "Margin Calculator", icon: Calculator },
  { to: "/sizing", label: "Position Sizing", icon: Scale },
  { to: "/journal", label: "Trade Journal", icon: BookOpen },
  { to: "/backtest", label: "Backtesting", icon: LineChart },
  { to: "/settings", label: "Settings", icon: Settings },
];

export { CandlestickChart };
