import type {
  EntrySeverity,
  KnowledgeEntry,
  KnowledgeIndex,
  SearchFilter,
  SearchHit,
} from "./types.js";

const FIELD_WEIGHTS = {
  title: 4,
  tags: 3,
  id: 2.5,
  summary: 2,
  body: 1,
} as const;

type FieldKey = keyof typeof FIELD_WEIGHTS;

const SEVERITY_RANK: Record<EntrySeverity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  tip: 1,
};

const BM25_K1 = 1.2;
const BM25_B = 0.5;

export function normalizeSearchText(text: string): string {
  return text.toLowerCase().replace(/ё/g, "е");
}

export function tokenize(text: string): string[] {
  const norm = normalizeSearchText(text);
  const rawTokens = norm.match(/[a-zа-я0-9]+/g);
  if (!rawTokens) return [];
  const filtered = rawTokens.filter((tok) => tok.length >= 2 || /^\d+$/.test(tok));
  return filtered.length > 0 ? filtered : rawTokens;
}

function commonPrefixLen(a: string, b: string): number {
  const max = Math.min(a.length, b.length);
  let i = 0;
  while (i < max && a.charCodeAt(i) === b.charCodeAt(i)) {
    i += 1;
  }
  return i;
}

function tokenMatchWeight(queryTerm: string, docToken: string): number {
  if (queryTerm === docToken) return 1;
  if (queryTerm.length >= 4 && docToken.length >= 4) {
    if (docToken.startsWith(queryTerm) || queryTerm.startsWith(docToken)) {
      return 0.85;
    }
    const prefix = commonPrefixLen(queryTerm, docToken);
    const minLen = Math.min(queryTerm.length, docToken.length);
    if (prefix >= 5 || (prefix >= 4 && prefix >= minLen - 2)) {
      return 0.72;
    }
  }
  return 0;
}

interface TokenizedDoc {
  entry: KnowledgeEntry;
  fields: Record<FieldKey, string[]>;
  fullNormTitle: string;
  fullNormId: string;
  fullNormSummary: string;
}

function tokenizeEntry(entry: KnowledgeEntry): TokenizedDoc {
  return {
    entry,
    fields: {
      title: tokenize(entry.title),
      tags: tokenize(entry.tags.join(" ")),
      id: tokenize(entry.id),
      summary: tokenize(entry.summary),
      body: tokenize(entry.body),
    },
    fullNormTitle: normalizeSearchText(entry.title),
    fullNormId: normalizeSearchText(entry.id),
    fullNormSummary: normalizeSearchText(entry.summary),
  };
}

function matchesFacetFilters(entry: KnowledgeEntry, filter: SearchFilter): boolean {
  if (filter.kind && entry.kind !== filter.kind) {
    return false;
  }
  if (filter.domain && entry.domain !== filter.domain) {
    return false;
  }
  if (filter.platform) {
    const hasPlatform =
      entry.platforms.includes(filter.platform) || entry.platforms.includes("all");
    if (!hasPlatform) {
      return false;
    }
  }
  if (filter.severity && entry.severity !== filter.severity) {
    return false;
  }
  if (filter.tag && filter.tag.trim()) {
    const wantedTag = normalizeSearchText(filter.tag.trim());
    const hasTag = entry.tags.some((t) => normalizeSearchText(t) === wantedTag);
    if (!hasTag) {
      return false;
    }
  }
  return true;
}

function fieldMatchScore(queryTerm: string, tokens: string[]): number {
  let sum = 0;
  for (const tok of tokens) {
    const w = tokenMatchWeight(queryTerm, tok);
    if (w > 0) sum += w;
  }
  return sum;
}

export function searchEntries(
  index: KnowledgeIndex,
  filter: SearchFilter = {},
): SearchHit[] {
  const candidates = index.entries.filter((entry) => matchesFacetFilters(entry, filter));
  const rawQuery = filter.query?.trim() ?? "";

  if (!rawQuery) {
    const sorted = [...candidates].sort((a, b) => {
      const sevDiff = SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
      if (sevDiff !== 0) return sevDiff;
      return a.id.localeCompare(b.id);
    });
    const limited = filter.limit !== undefined ? sorted.slice(0, Math.max(0, filter.limit)) : sorted;
    return limited.map((entry) => ({
      entry,
      score: SEVERITY_RANK[entry.severity],
      matchedTerms: [],
    }));
  }

  const queryTerms = Array.from(new Set(tokenize(rawQuery)));
  if (queryTerms.length === 0) {
    return [];
  }

  const allDocs = index.entries.map(tokenizeEntry);
  const totalDocs = allDocs.length;
  if (totalDocs === 0) {
    return [];
  }

  const fieldKeys = Object.keys(FIELD_WEIGHTS) as FieldKey[];
  const avgLengths: Record<FieldKey, number> = {
    title: 1,
    tags: 1,
    id: 1,
    summary: 1,
    body: 1,
  };

  for (const key of fieldKeys) {
    let totalLen = 0;
    for (const doc of allDocs) {
      totalLen += doc.fields[key].length;
    }
    avgLengths[key] = Math.max(1, totalLen / totalDocs);
  }

  const dfMap = new Map<string, number>();
  for (const term of queryTerms) {
    let df = 0;
    for (const doc of allDocs) {
      let matched = false;
      for (const key of fieldKeys) {
        if (doc.fields[key].some((tok) => tokenMatchWeight(term, tok) > 0)) {
          matched = true;
          break;
        }
      }
      if (matched) df += 1;
    }
    dfMap.set(term, df);
  }

  const docById = new Map<string, TokenizedDoc>();
  for (const doc of allDocs) {
    docById.set(doc.entry.id, doc);
  }

  const normQuery = normalizeSearchText(rawQuery);
  const hits: SearchHit[] = [];

  for (const entry of candidates) {
    const doc = docById.get(entry.id) ?? tokenizeEntry(entry);
    let score = 0;
    const matchedTerms: string[] = [];

    for (const term of queryTerms) {
      const df = dfMap.get(term) ?? 0;
      if (df === 0) continue;

      let pseudoTf = 0;
      for (const key of fieldKeys) {
        const tokens = doc.fields[key];
        const rawMatch = fieldMatchScore(term, tokens);
        if (rawMatch > 0) {
          const normFactor = 1 - BM25_B + BM25_B * (tokens.length / avgLengths[key]);
          pseudoTf += FIELD_WEIGHTS[key] * (rawMatch / Math.max(0.25, normFactor));
        }
      }

      if (pseudoTf > 0) {
        matchedTerms.push(term);
        const idf = Math.log((totalDocs - df + 0.5) / (df + 0.5) + 1);
        score += idf * ((pseudoTf * (BM25_K1 + 1)) / (pseudoTf + BM25_K1));
      }
    }

    if (score <= 0) continue;

    const coverageBonus = (matchedTerms.length / queryTerms.length) * 1.5;
    let phraseBonus = 0;
    if (normQuery.length >= 3) {
      if (doc.fullNormId.includes(normQuery)) phraseBonus += 2.5;
      if (doc.fullNormTitle.includes(normQuery)) phraseBonus += 2.0;
      if (doc.fullNormSummary.includes(normQuery)) phraseBonus += 0.8;
    }

    hits.push({
      entry,
      score: Number((score + coverageBonus + phraseBonus).toFixed(4)),
      matchedTerms,
    });
  }

  hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const sevDiff = SEVERITY_RANK[b.entry.severity] - SEVERITY_RANK[a.entry.severity];
    if (sevDiff !== 0) return sevDiff;
    return a.entry.id.localeCompare(b.entry.id);
  });

  const limit = filter.limit !== undefined ? Math.max(0, filter.limit) : 20;
  return hits.slice(0, limit);
}
