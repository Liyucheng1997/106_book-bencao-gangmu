import type { BaseEntry, EntryMatch } from '../shared/catalog'

export type Category = {
  id: string
  name: string
  mark: string
  count: number
  tone: string
  note: string
}

export type Stats = {
  volumes: number
  categories: number
  subcategories: number
  entries: number
  prescriptions: number
  illustrations: number
  demoEntries: number
}

export type CatalogMedia = {
  status: 'matched' | 'review' | 'missing' | 'pending'
  confidence: 'high' | 'medium' | 'none'
  thumbnailUrl?: string
  imageUrl?: string
  rawUrl?: string
  note?: string
  sourcePage?: string
  license?: string
  artist?: string
  matchedTitle?: string
  identifiedAs?: string
  provider?: string
  generatedBy?: unknown
}

export type CatalogEntry = BaseEntry & {
  media: CatalogMedia
  aliases: string[]
  /** 搜索时说明命中在哪里，如别名、主治 */
  match?: EntryMatch
}

export type CatalogMeta = {
  total: number
  page: number
  limit: number
  pages: number
  /** 不限部类时的命中总数 */
  all: number
  counts: Record<string, number>
  chapters: Array<{ id: string; label: string; count: number }>
}

export type CatalogDetailSection = {
  title: string
  kind: 'overview' | 'names' | 'form' | 'preparation' | 'properties' | 'uses' | 'commentary' | 'prescriptions' | 'other'
  original: string
  translation?: string
}

export type CatalogDetail = CatalogEntry & {
  sections: CatalogDetailSection[]
  summary?: string
  retrievedAt: string
  prev?: EntryBrief
  next?: EntryBrief
}

export type EntryBrief = { id: string; name: string }

export type CatalogStats = {
  total: number
  matched: number
  review: number
  missing: number
  pending: number
}

export type GenerationJob = {
  id: string
  status: 'idle' | 'running' | 'complete' | 'failed' | 'stopped'
  startedAt?: string
  endedAt?: string
  total: number
  completed: number
  succeeded: number
  failed: number
  reused: number
  current?: { id: string; name: string }
  latest?: { id: string; name: string; imageUrl?: string; error?: string }
  model: string
  style?: string
  mode: string
  limit?: number
  category?: string
  overwrite: boolean
  estimatedInputTokens: number
  estimatedImageTokens: number
  estimatedTotalTokens: number
  estimatedStandardUsd: number
  estimatedBatchUsd: number
  totals?: {
    promptTokenCount?: number
    candidatesTokenCount?: number
    totalTokenCount?: number
    estimatedInputTokens?: number
    estimatedImageTokens?: number
    estimatedTotalTokens?: number
    standardUsd?: number
    batchUsd?: number
  }
  pricing?: Record<string, number>
  logs: string[]
}
