export type Region = 'IN' | 'WORLD' | 'PK';
export type TimeRange = '24h' | '4h';
export interface Trend {
  id: string; title: string; query: string; region: Region; range: TimeRange;
  language: string; searchLanguage: string; year?: number; score?: number;
  growth?: number; breakout: boolean; batchId: string; sourceUrl: string;
  collectedAt: string; firstDetected: string; confidence: 'user-imported' | 'provider-reported';
  provider?: 'searchapi'; seed?: string; queryKind?: 'top' | 'rising' | 'top+rising';
  providerSourceUrl?: string;
  verified: boolean; rank?: number; previousRank?: number;
}
export interface Keyword { id: string; term: string; enabled: boolean; priority: number }
export interface ScanLog {
  id: string; at: string; status: 'restricted' | 'success' | 'error';
  message: string; checked: number; discovered: number;
}
export interface Settings {
  notifications: boolean; growthThreshold: number; regions: Region[]; retentionDays: number;
}
export interface AppData {
  trends: Trend[]; keywords: Keyword[]; watchlist: string[]; logs: ScanLog[]; settings: Settings;
}
