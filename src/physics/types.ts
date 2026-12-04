/** One country, as written by scripts/build-shapes.ts. All lengths in metres; area is 1 m². */
export interface CountryShape {
  /** ISO 3166-1 alpha-2, lower case (also the flag file name). */
  id: string;
  name: string;
  /** Real area of the landmass used, km². */
  areaKm2: number;
  /** Share of the country's land in that landmass (islands and exclaves are left out). */
  mainShare: number;
  /** Convex hull, CCW, flat [x0, y0, x1, y1, ...]. Only this touches a flat slope. */
  hull: number[];
  /** Outline for drawing: outer ring then holes, each flat [x, y, ...]. */
  rings: number[][];
  /** Second moments of area about the centroid (from the full-detail outline). */
  moments: { Sxx: number; Syy: number; Sxy: number };
  /** Slope above which it can't sit still in any orientation (degrees). */
  mustRollDeg: number;
  /** 4πA/P² of the hull (1 = circle). */
  roundness: number;
  /** COM distance from the hull's own centroid, / √area. */
  comOffset: number;
  sourcePoints: number;
}

export interface RankingRow {
  id: string;
  name: string;
  rank: number;
  /** 0–100. */
  score: number;
  /** Share of starts, over every slope and orientation, that crossed the finish line. */
  finishRate: number;
  /** Mean distance as a share of the course length. */
  meanDistance: number;
  /** Mean finish time (s) over starts that finished, at the standard slope. */
  meanFinishTime: number | null;
  mustRollDeg: number;
  roundness: number;
  /** Per slope: finish share. */
  bySlope: Record<string, number>;
}

export interface RankingFile {
  generated: string;
  method: string;
  slopes: number[];
  starts: number;
  courseLength: number;
  rows: RankingRow[];
}
