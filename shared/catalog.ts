/**
 * 目录的排序、筛选、搜索与正文要点抽取。
 * 本地 Express（server/index.ts）、线上静态版（pages/demo-api.ts）和前端共用这一份。
 */
export type BaseEntry = {
  id: string
  name: string
  traditionalName: string
  category: string
  chapter: string
  chapterOrder: number
  sourceUrl: string
  sourceAnchor: string
}
export type TextSection = { kind: string; title: string; original: string; translation?: string }
export type EntryMatch = { label: string; text: string }
export type SearchText = { summary?: string; uses?: string }

/* ---------- 卷次与类名 ---------- */
const categoryOrder = ['water', 'fire', 'earth', 'metal-stone', 'herb', 'grain', 'vegetable', 'fruit', 'wood', 'utensil', 'insect', 'scale', 'shell', 'bird', 'beast', 'human']

/** 正文目录只写“草之一”，这里补上原著该卷的类名。 */
const chapterNames: Record<string, string> = {
  金石之一: '金类', 金石之二: '玉类', 金石之三: '石类上', 金石之四: '石类下', 金石之五: '卤石类',
  草之一: '山草上', 草之二: '山草下', 草之三: '芳草', 草之四: '隰草上', 草之五: '隰草下', 草之六: '毒草',
  草之七: '蔓草', 草之八: '水草', 草之九: '石草', 草之十: '苔类', 雜草: '杂草',
  穀之一: '麻麦稻', 穀之二: '稷粟', 穀之三: '菽豆', 穀之四: '造酿',
  菜之一: '荤辛', 菜之二: '柔滑', 菜之三: '蓏菜、水菜、芝栭',
  果之一: '五果', 果之二: '山果', 果之三: '夷果', 果之四: '味类', 果之五: '蓏类', 果之六: '水果',
  木之一: '香木', 木之二: '乔木', 木之三: '灌木', 木之四: '寓木', 木之五: '苞木', 木之六: '杂木',
  蟲之一: '卵生上', 蟲之二: '卵生下', 蟲之三: '化生', 蟲之四: '湿生',
  鱗之一: '龙类', 鱗之二: '蛇类', 鱗之三: '有鳞鱼', 鱗之四: '无鳞鱼',
  介之一: '龟鳖', 介之二: '蚌蛤',
  禽之一: '水禽', 禽之二: '原禽', 禽之三: '林禽', 禽之四: '山禽',
  獸之一: '畜类', 獸之二: '兽类', 獸之三: '鼠类', 獸之四: '寓怪',
}
export const chapterLabel = (chapter: string) => chapterNames[chapter] || chapter

const chineseNumbers = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
const chapterRank = (chapter: string) => {
  const number = chineseNumbers.findIndex((value) => chapter.endsWith(`之${value}`))
  if (number >= 0) return number + 1
  return chapter === '雜草' ? 99 : 0
}

const byOriginal = (a: BaseEntry, b: BaseEntry) =>
  categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category)
  || chapterRank(a.chapter) - chapterRank(b.chapter)
  || a.chapterOrder - b.chapterOrder

const hasHan = (value: string) => /[\u4e00-\u9fff]/.test(value)
const byName = (a: BaseEntry, b: BaseEntry) =>
  Number(!hasHan(a.name)) - Number(!hasHan(b.name))
  || a.name.localeCompare(b.name, 'zh-CN-u-co-pinyin')
  || byOriginal(a, b)

/* ---------- 从《释名》《气味》《主治》里抽要点 ---------- */
const speaker = /[^。、，；\s]{1,8}(?:曰|云)\s*[︰：:]/
const notAlias = /^(?:又|其|此|亦|今|时|即|并|以|俗|一名|见|详|旧|音|如|故人|不可)|如$|[名曰云者也乃未皆]|同上|降为|有睫/

/** 释名首段的“（《本经》上品）” */
export const sourceOf = (names?: string) => {
  const head = /^（([^）]*)）/.exec(names?.trim() || '')
  const part = head?.[1].split('。').find((item) => item.includes('《'))?.trim()
  return part && !/\s/.test(part) ? part : ''
}

/** 释名除了出处之外是否还有内容 */
export const isSourceOnly = (names: string) => /^（[^）]*）$/.test(names.trim())

/** 释名里开头列出的别名，如“黑金（《说文》）、乌金。” */
export const aliasesOf = (name: string, names?: string): string[] => {
  const paragraphs = (names || '').split(/\n\n+/).map((item) => item.trim())
  const list = paragraphs.find((item) => item && !/^（[^）]*）$/.test(item))
  if (!list) return []
  let text = list.replace(/^（[^）]*(?:上品|中品|下品|《[^）]*》)）/, '')
  const said = speaker.exec(text)
  if (said) text = text.slice(0, said.index)
  // 残缺的括号（原文缺字）到此为止
  text = text.replace(/（[^（）]*）/g, '').replace(/（.*$/s, '')
  // 只取第一句，后面多为释义
  text = text.split('。')[0]
  const seen = new Set<string>()
  for (const token of text.split(/[、，；]/)) {
    // 内部有空格或字母的，是底本缺字，不可信
    const alias = token.trim()
    if (alias.length < 2 || alias.length > 7 || !/^[\u3400-\u9fff\u{20000}-\u{3ffff}]+$/u.test(alias)) continue
    if (notAlias.test(alias) || alias === name) continue
    seen.add(alias)
  }
  return [...seen]
}

/** 气味首句，如“甘，微寒，无毒” */
export const natureOf = (properties?: string) => {
  const first = (properties || '').trim().split(/[。\n]/)[0].replace(/（[^）]*）/g, '').trim()
  return first && first !== '缺' && first.length <= 18 && !/^同|[曰云︰：]/.test(first) && /[毒寒温平热凉辛甘苦酸咸涩淡]/.test(first) ? first : ''
}

/** 主治开头一两句，供详情页概览 */
export const usesOf = (uses?: string, max = 56) => {
  const first = (uses || '').trim().split(/\n/)[0].replace(/（[^）]*）/g, '').trim()
  if (first.length <= max) return first
  const cut = Math.max(first.lastIndexOf('。', max), first.lastIndexOf('；', max), first.lastIndexOf('，', max))
  return `${first.slice(0, cut > 12 ? cut : max)}……`
}

/* ---------- 列表查询 ---------- */
export type CatalogQuery = {
  q?: string
  category?: string
  chapter?: string
  sort?: string
  media?: string
  page?: number
  limit?: number
}
export type CatalogSource<T extends BaseEntry> = {
  catalog: T[]
  aliases: Record<string, string[]>
  /** 主治与提要，仅在有搜索词时才需要 */
  text: Record<string, SearchText>
  mediaStatus: (id: string) => string
}

const snippet = (text: string, at: number, length: number) => {
  const start = Math.max(0, at - 8)
  const end = Math.min(text.length, at + length + 16)
  return `${start > 0 ? '…' : ''}${text.slice(start, end).replace(/^[，。、；：）》！？\s]+/, '').replace(/\s+/g, ' ')}${end < text.length ? '…' : ''}`
}

/** 返回相关度（越小越靠前）与命中说明；没命中返回 null。 */
const matchEntry = (entry: BaseEntry, query: string, aliases: string[], text?: SearchText): { rank: number; match?: EntryMatch } | null => {
  const names = [entry.name, entry.traditionalName].map((item) => item.toLowerCase())
  if (names.includes(query)) return { rank: 0 }
  if (aliases.includes(query)) return { rank: 1, match: { label: '别名', text: query } }
  if (names.some((item) => item.includes(query))) return { rank: 2 }
  const alias = aliases.find((item) => item.includes(query))
  if (alias) return { rank: 3, match: { label: '别名', text: alias } }
  const chapter = chapterLabel(entry.chapter)
  if (entry.chapter === query || chapter === query) return { rank: 4, match: { label: '类别', text: chapter } }
  // 单字在正文里几乎处处命中，没有意义
  if (query.length < 2 || !text) return null
  const inUses = text.uses?.indexOf(query) ?? -1
  if (inUses >= 0) return { rank: 5, match: { label: '主治', text: snippet(text.uses!, inUses, query.length) } }
  const inSummary = text.summary?.indexOf(query) ?? -1
  if (inSummary >= 0) return { rank: 6, match: { label: '提要', text: snippet(text.summary!, inSummary, query.length) } }
  return null
}

export const queryCatalog = <T extends BaseEntry>(source: CatalogSource<T>, params: CatalogQuery) => {
  const query = (params.q || '').trim().toLowerCase()
  const category = params.category && params.category !== 'all' ? params.category : ''
  const chapter = params.chapter || ''
  const mediaStatus = params.media && params.media !== 'all' ? params.media : ''
  const page = Math.max(1, Math.floor(params.page || 1))
  const limit = Math.min(60, Math.max(1, Math.floor(params.limit || 24)))

  const compare = params.sort === 'name' ? byName : byOriginal
  const hits = [...source.catalog].sort(compare).flatMap((entry) => {
    if (mediaStatus && source.mediaStatus(entry.id) !== mediaStatus) return []
    if (!query) return [{ entry, rank: 0, match: undefined as EntryMatch | undefined }]
    const result = matchEntry(entry, query, source.aliases[entry.id] || [], source.text[entry.id])
    return result ? [{ entry, rank: result.rank, match: result.match }] : []
  })
  if (query) hits.sort((a, b) => a.rank - b.rank) // 稳定排序，同级保持原次序

  // 各部命中数：分类标签直接当作搜索结果的分面
  const counts: Record<string, number> = {}
  for (const { entry } of hits) counts[entry.category] = (counts[entry.category] || 0) + 1

  const inCategory = category ? hits.filter(({ entry }) => entry.category === category) : hits
  const chapterCounts = new Map<string, number>()
  if (category) for (const { entry } of inCategory) chapterCounts.set(entry.chapter, (chapterCounts.get(entry.chapter) || 0) + 1)
  const chapters = [...chapterCounts]
    .sort(([a], [b]) => chapterRank(a) - chapterRank(b))
    .map(([id, count]) => ({ id, label: chapterLabel(id), count }))

  const filtered = chapter ? inCategory.filter(({ entry }) => entry.chapter === chapter) : inCategory
  const start = (page - 1) * limit
  return {
    data: filtered.slice(start, start + limit).map(({ entry, match }) => ({ ...entry, aliases: source.aliases[entry.id] || [], match })),
    meta: { total: filtered.length, page, limit, pages: Math.ceil(filtered.length / limit), all: hits.length, counts, chapters },
  }
}

/** 原著次序里的前后条目，供直接打开链接时翻看 */
export const neighborsOf = (catalog: BaseEntry[], id: string) => {
  const sorted = [...catalog].sort(byOriginal)
  const index = sorted.findIndex((entry) => entry.id === id)
  const brief = (entry?: BaseEntry) => entry && { id: entry.id, name: entry.name }
  return { prev: brief(sorted[index - 1]), next: brief(sorted[index + 1]) }
}

/** 把正文整理成搜索用的别名表与文本表 */
export const buildSearchIndex = (details: Record<string, { name: string; summary?: string; sections: TextSection[] }>) => {
  const aliases: Record<string, string[]> = {}
  const text: Record<string, SearchText> = {}
  for (const [id, detail] of Object.entries(details)) {
    const section = (kind: string) => detail.sections.find((item) => item.kind === kind)
    const found = aliasesOf(detail.name, section('names')?.original)
    if (found.length) aliases[id] = found
    const uses = section('uses')
    text[id] = {
      summary: detail.summary,
      uses: [uses?.translation, uses?.original].filter(Boolean).join(' ') || undefined,
    }
  }
  return { aliases, text }
}
