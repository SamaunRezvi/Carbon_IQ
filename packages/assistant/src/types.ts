/** A curated passage. Nothing enters the base without a source. */
export interface KnowledgeUnit {
  readonly id: string;
  readonly title: string;
  readonly text: string;
  readonly source: string;
  readonly licence: string;
  readonly retrieved: string;
  /** Null until a second person has checked the unit. */
  readonly reviewer: string | null;
}

export interface PlotFact {
  readonly id: string;
  readonly site: string;
  readonly stand: string;
  readonly position: string | null;
  readonly ageYears: number | null;
  readonly surveyedAt: string | null;
  readonly structureIndex: number;
  readonly point: number | null;
  readonly lower: number | null;
  readonly haircut: number | null;
}

export interface SiteFact {
  readonly site: string;
  readonly plots: number;
  readonly coverage: number;
  readonly medianHaircut: number;
}

export interface SourceFact {
  readonly title: string;
  readonly attribution: string;
  readonly licence: string;
  readonly url: string;
  readonly retrievedAt: string;
}

/** Soil organic carbon of one plot, estimated from its soil cores. */
export interface SoilFact {
  readonly id: string;
  /** Layers with a kept sample, of five. */
  readonly layers: number;
  /** Layers with a carbon estimate. */
  readonly estimated: number;
  /** Mg C per hectare in the top 1 m; null unless all five layers have an estimate. */
  readonly total: number | null;
  /** Mg C per hectare in the layers with an estimate, and the depth in cm they cover. */
  readonly kept: number;
  readonly keptDepth: number;
  /** Layers with loss on ignition above the range the equation was fitted on. */
  readonly beyondFit: number;
  /** Layers where the equation fell below zero and that count as zero. */
  readonly floored: number;
}

/** Biomass and biomass carbon of one plot's measured stems, per hectare. */
export interface BiomassFact {
  readonly id: string;
  readonly trees: number;
  readonly saplings: number;
  /** Mg per hectare, trees and saplings together. */
  readonly agb: number;
  readonly bgb: number;
  /** Mg C per hectare. */
  readonly treeCarbon: number;
  readonly saplingCarbon: number;
  readonly carbon: number;
  /** Lowest and highest Mg C per hectare across the equations of the paper's Table S1. */
  readonly spread: readonly [number, number];
}

/** Indicative forecast of one site whose plots may be offered now, per hectare. */
export interface ForecastFact {
  readonly site: string;
  /** Years ahead, starting with 0 for now. */
  readonly horizons: readonly number[];
  /** Mean tCO2e per hectare of trees and saplings at each horizon. */
  readonly tonnes: readonly number[];
  /** The same, counted at the site's lower bound: the prototype credit. */
  readonly credit: readonly number[];
  readonly withheld: number;
  /** True at a horizon where some plot is past the last age the growth curve covers. */
  readonly capped: readonly boolean[];
  /** The last age the growth curve covers, in years. */
  readonly maxAge: number;
  readonly citation: string;
}

/** Indicative forecast of one plot that may be offered now. */
export interface PlotForecastFact {
  readonly id: string;
  readonly site: string;
  readonly age: number;
  readonly horizons: readonly number[];
  readonly tonnes: readonly number[];
  readonly credit: readonly number[];
  readonly withheld: number;
  readonly capped: readonly boolean[];
}

/** Storms whose reported wind radii reached a site, from the best-track record. */
export interface StormFact {
  readonly site: string;
  readonly first: number;
  readonly last: number;
  readonly gale: readonly { readonly year: number; readonly name: string }[];
  readonly hurricane: readonly { readonly year: number; readonly name: string }[];
}

/** How many plots must be measured before a held-back site can be offered. */
export interface UnlockFact {
  readonly site: string;
  readonly coverageNow: number;
  readonly withheldNow: number;
  /** Null when the site does not open within its surveyed plots. */
  readonly measure: number | null;
  readonly coverageAfter: number | null;
  readonly withheldAfter: number | null;
  readonly opens: number;
  readonly creditPerHectare: number | null;
  readonly surveyed: number;
}

export interface LedgerFact {
  readonly entries: number;
  readonly valid: boolean;
}

/** Everything the tools can read. The assistant gets no write access to any of it. */
export interface Evidence {
  readonly plots: readonly PlotFact[];
  readonly sites: readonly SiteFact[];
  readonly overall: {
    readonly plots: number;
    readonly sites: number;
    readonly coverage: number;
    readonly medianHaircut: number;
    readonly level: number;
  };
  readonly sources: readonly SourceFact[];
  readonly soil: readonly SoilFact[];
  readonly biomass: readonly BiomassFact[];
  readonly forecast: readonly ForecastFact[];
  readonly plotForecast: readonly PlotForecastFact[];
  readonly storms: readonly StormFact[];
  readonly unlock: readonly UnlockFact[];
  readonly ledger: () => LedgerFact;
}

export type Language = "en" | "bn";

export interface Fact {
  readonly label: string;
  readonly value: string;
}

/** What a tool returned. Every figure in an answer has to appear here. */
export interface ToolResult {
  readonly tool: string;
  readonly args: Readonly<Record<string, string>>;
  readonly ok: boolean;
  /** Identifier an answer cites for this result. */
  readonly cite: string;
  readonly facts: readonly Fact[];
}

export type Outcome = "answer" | "abstain" | "refuse";

export interface Draft {
  readonly text: string;
  readonly citations: readonly string[];
}

export interface Answer {
  readonly outcome: Outcome;
  readonly language: Language;
  readonly text: string;
  readonly citations: readonly string[];
  readonly trace: readonly ToolResult[];
  readonly units: readonly KnowledgeUnit[];
  /** Why the answer was replaced, when the verify step blocked a draft. */
  readonly blocked: string | null;
}

/** Writes a draft from tool results. A language model can replace the default one. */
export type Drafter = (input: {
  readonly question: string;
  readonly language: Language;
  readonly trace: readonly ToolResult[];
  readonly units: readonly KnowledgeUnit[];
}) => Draft;
