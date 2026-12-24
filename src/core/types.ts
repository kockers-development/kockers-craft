export type EntryKind = "principle" | "anti-pattern" | "rule" | "checklist" | "recipe";

export type EntryDomain =
  | "design"
  | "ui-ux"
  | "performance"
  | "architecture"
  | "copy"
  | "qa"
  | "platform";

export type EntryPlatform =
  | "all"
  | "windows-tauri"
  | "android-compose"
  | "web"
  | "browser-ext"
  | "desktop";

export type EntrySeverity = "critical" | "high" | "medium" | "tip";

export interface KnowledgeEntry {
  id: string;
  title: string;
  kind: EntryKind;
  domain: EntryDomain;
  platforms: EntryPlatform[];
  severity: EntrySeverity;
  tags: string[];
  summary: string;
  body: string;
  filePath: string;
  demoId?: string;
  ruleId?: string;
  source?: string;
  updated: string;
  avoid?: string;
  instead?: string;
}

export interface StyleColorSet {
  ground: string;
  surface: string;
  raised: string;
  fg: string;
  dim: string;
  accent: string;
  accentInk: string;
  danger: string;
  ok: string;
  line: string;
}

export interface StyleDefinition {
  id: string;
  name: string;
  tagline: string;
  status: "stable" | "draft" | "custom";
  author: string;
  bestFor: string[];
  avoidFor: string[];
  palette: {
    dark: StyleColorSet;
    light: StyleColorSet;
  };
  radii: Record<string, string>;
  motion: {
    philosophy: string;
    curves: Record<string, string>;
    durations: Record<string, string>;
  };
  typography: {
    displayFont: string;
    bodyFont: string;
    monoFont: string;
    notes: string;
  };
  principles: string[];
  previewPreset: string;
  guide: string;
  tokensCss: string;
  tokensJson: Record<string, unknown>;
  dirPath: string;
  law?: string;
  boundary?: string;
  signature?: string[];
  coverTone?: "dark" | "light";
  cover?: boolean;
  book?: boolean;
  kit?: boolean;
  kitStacks?: string[];
}

export interface KnowledgeIndex {
  version: string;
  builtAt: string;
  counts: {
    total: number;
    byKind: Record<EntryKind, number>;
    byPlatform: Record<string, number>;
    styles: number;
    projects?: number;
  };
  entries: KnowledgeEntry[];
  styles: StyleDefinition[];
  projects?: ProjectProfile[];
}

export type ProjectScope = "org" | "local";

export type ProjectDesignMode =
  | "preserve"
  | "audit-only"
  | "adopt-style"
  | "extract-style"
  | "redesign";

export type ProjectDesignStatus =
  | "approved"
  | "in-progress"
  | "needs-cleanup"
  | "frozen";

export interface ProjectMatch {
  repo?: string;
  dirName?: string;
  pathPrefix?: string;
}

export interface ProjectProfile {
  id: string;
  name: string;
  scope: ProjectScope;
  designMode: ProjectDesignMode;
  designStatus: ProjectDesignStatus;
  styleId?: string;
  platforms: EntryPlatform[];
  match: ProjectMatch;
  ignoreRules?: string[];
  notes?: string;
  folderIcon?: "declined";
  updated: string;
}

export interface SearchFilter {
  query?: string;
  kind?: EntryKind;
  domain?: EntryDomain;
  platform?: EntryPlatform;
  severity?: EntrySeverity;
  tag?: string;
  limit?: number;
}

export interface SearchHit {
  entry: KnowledgeEntry;
  score: number;
  matchedTerms: string[];
}

export type BriefTaskType = "new-app" | "redesign" | "feature" | "bugfix" | "audit" | "copy";

export interface CheckIssue {
  ruleId: string;
  entryId: string;
  severity: "error" | "warning" | "info";
  category: "layout" | "anti-slop" | "performance" | "ru-text" | "git";
  file: string;
  line: number;
  snippet: string;
  message: string;
  suggestion: string;
}

export interface CheckResult {
  filesChecked: number;
  issues: CheckIssue[];
  summary: {
    errors: number;
    warnings: number;
    infos: number;
  };
}
