/**
 * 静态演示后端 —— 本草万象（GitHub Pages 用）。
 * 由 scripts/build-pages.ts 打包成 demo-api.js，拦截 /api 请求并读取静态 JSON；
 * 查询逻辑与本地服务器共用 shared/catalog.ts。
 * 原典正文按条目拆成 data/details/{id}.json，打开详情时才加载；
 * 主治与提要（search-text.json）第一次搜索时才加载。图片生成属于本地工具，线上不提供。
 */
import { neighborsOf, queryCatalog, type BaseEntry, type SearchText } from '../shared/catalog'

type Media = { entryId: string; status: string; [key: string]: unknown }
type Json = Record<string, unknown>

/* 站点根路径取自本脚本自身的地址，部署到任何子路径都不用改代码 */
const BASE = new URL('./', (document.currentScript as HTMLScriptElement).src).pathname
const PREFIX = BASE.replace(/\/$/, '')
const realFetch = window.fetch.bind(window)

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

/* 数据里的本地图片路径是站点根目录的绝对路径，补上子路径前缀 */
const fixPaths = (item: Media): Media => {
  const fixed = { ...item }
  for (const [key, value] of Object.entries(item)) {
    if (typeof value === 'string' && /^\/(generated-herbs|herbs)\//.test(value)) fixed[key] = PREFIX + value
  }
  return fixed
}

const cache = new Map<string, Promise<unknown>>()
const load = <T>(name: string, transform?: (data: T) => T): Promise<T> => {
  let pending = cache.get(name) as Promise<T> | undefined
  if (!pending) {
    pending = realFetch(BASE + name).then(async (response) => {
      if (!response.ok) throw new Error(`${response.status} ${name}`)
      const data = await response.json() as T
      return transform ? transform(data) : data
    })
    cache.set(name, pending)
    pending.catch(() => cache.delete(name))
  }
  return pending
}

const loadCatalog = () => load<BaseEntry[]>('data/catalog.json')
const loadAliases = () => load<Record<string, string[]>>('data/aliases.json')
const loadMedia = async () => {
  const media = await load<Media[]>('data/media-manifest.json', (items) => items.map(fixPaths))
  return new Map(media.map((item) => [item.entryId, item]))
}
const noMedia = { status: 'pending', confidence: 'none' }

const handle = async (url: string): Promise<Response> => {
  const target = new URL(url, location.href)
  const path = target.pathname.replace(/^.*\/api\//, '/api/')
  const params = target.searchParams

  if (path === '/api/categories') return json(await load('fx-categories.json'))
  if (path === '/api/stats') return json(await load('fx-stats.json'))
  if (path === '/api/catalog/stats') return json(await load('fx-catalog-stats.json'))

  if (path === '/api/catalog') {
    const q = params.get('q')?.trim() || ''
    const [catalog, media, aliases, text] = await Promise.all([
      loadCatalog(), loadMedia(), loadAliases(),
      q ? load<Record<string, SearchText>>('data/search-text.json') : {},
    ])
    const { data, meta } = queryCatalog(
      { catalog, aliases, text, mediaStatus: (id) => media.get(id)?.status || 'pending' },
      {
        q, category: params.get('category') || '', chapter: params.get('chapter') || '', sort: params.get('sort') || '',
        media: params.get('media') || '', page: Number(params.get('page') || 1), limit: Number(params.get('limit') || 24),
      },
    )
    return json({ data: data.map((entry) => ({ ...entry, media: media.get(entry.id) || noMedia })), meta })
  }

  const detailId = /^\/api\/catalog\/([^/]+)$/.exec(path)
  if (detailId) {
    const id = decodeURIComponent(detailId[1])
    const [catalog, media, aliases] = await Promise.all([loadCatalog(), loadMedia(), loadAliases()])
    const entry = catalog.find((item) => item.id === id)
    if (!entry) return json({ error: '未找到该本草条目' }, 404)
    try {
      const local = await load<Json>(`data/details/${encodeURIComponent(id)}.json`)
      return json({ data: { ...entry, media: media.get(id) || noMedia, aliases: aliases[id] || [], ...neighborsOf(catalog, id), ...local } })
    } catch {
      return json({ error: '该条目的原典正文未包含在演示数据中', sourceUrl: entry.sourceUrl }, 502)
    }
  }
  return json({ error: `演示版未提供 ${path}` }, 404)
}

window.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  return /\/api\//.test(url) ? handle(url) : realFetch(input, init)
}
