export type Placement = {
  body: string;          // e.g., "Sun"
  deg: number;           // absolute ecliptic longitude (0..360)
  sign: string;          // e.g., "Leo"
  house?: number;        // 1..12
  wave: number;          // 1..10
  decan: string;         // e.g., "Leo II"
  mirror?: number;       // absolute mirror degree (0..360), optional
  sabian?: string;       // optional text
  chandra?: string;      // optional text
};

export type ChartDoc = {
  placements: Placement[];
  meta?: { tz?: string; location?: string; name?: string; datetime?: string };
};
