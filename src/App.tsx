import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Info, Leaf, LoaderCircle, Search, Shuffle, Wrench, X } from 'lucide-react'
import { chapterLabel } from '../shared/catalog'
import About from './About'
import Detail from './Detail'
import Workshop, { useGeneration, workshopAvailable } from './Workshop'
import { cardImage, isGeneratedMedia, splitName } from './media'
import { useRoute } from './route'
import type { CatalogEntry, CatalogMeta, CatalogStats, Category } from './types'

const PAGE_SIZE = 36
const emptyStats: CatalogStats = { total: 1712, matched: 0, review: 0, missing: 0, pending: 0 }
const formatNumber = (value: number) => value.toLocaleString('zh-CN')
const shortName = (name: string) => name.replace(/部$/, '')

type Listing = { key: string; entries: CatalogEntry[]; meta?: CatalogMeta; page: number; failed?: boolean }

const fetchPage = async (params: string, page: number, signal?: AbortSignal): Promise<{ data: CatalogEntry[]; meta: CatalogMeta }> => {
  const response = await fetch(`/api/catalog?${params}&page=${page}&limit=${PAGE_SIZE}`, { signal })
  if (!response.ok) throw new Error(`目录加载失败：${response.status}`)
  return response.json()
}

function Highlight({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1
  if (at < 0) return <>{text}</>
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + query.length)}</mark>{text.slice(at + query.length)}</>
}

function Card({ entry, query, onOpen }: { entry: CatalogEntry; query: string; onOpen: (id: string) => void }) {
  const image = cardImage(entry.media)
  const drawn = isGeneratedMedia(entry.media)
  const name = splitName(entry.name)
  return (
    <button className="specimen-open" data-entry={entry.id} onClick={() => onOpen(entry.id)}>
      <span className={`specimen-plate ${drawn ? 'is-drawing' : image ? 'is-photo' : 'is-empty'}`}>
        {image && (
          <img
            src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer"
            onError={(event) => { event.currentTarget.parentElement?.classList.add('is-broken') }}
          />
        )}
        <span className="specimen-placeholder"><Leaf size={26} strokeWidth={1.1} /><small>图像整理中</small></span>
        <span className="specimen-seal" title={drawn ? '依原典绘制的示意图' : '实物摄影'} aria-hidden="true">{drawn ? '绘' : '摄'}</span>
      </span>
      <span className="specimen-caption">
        <strong>{name.main}{name.aside && <small>{name.aside}</small>}</strong>
        {entry.match ? (
          <span className="specimen-match"><b>{entry.match.label}</b><Highlight text={entry.match.text} query={query} /></span>
        ) : (
          <span className="specimen-note">
            {entry.aliases.length ? `又名 ${entry.aliases.slice(0, 3).join('、')}` : chapterLabel(entry.chapter)}
          </span>
        )}
      </span>
    </button>
  )
}

export default function App() {
  const { route, navigate, closeOverlay } = useRoute()
  const [categories, setCategories] = useState<Category[]>([])
  const [stats, setStats] = useState(emptyStats)
  const [listing, setListing] = useState<Listing>({ key: '', entries: [], page: 0 })
  const [loadingMore, setLoadingMore] = useState(false)
  const [draft, setDraft] = useState(route.q)
  const [workshopOpen, setWorkshopOpen] = useState(false)
  const composing = useRef(false)
  const sentinel = useRef<HTMLDivElement>(null)
  const chipRow = useRef<HTMLDivElement>(null)

  const params = useMemo(() => {
    const search = new URLSearchParams({ sort: route.sort })
    if (route.q) search.set('q', route.q)
    if (route.category !== 'all') search.set('category', route.category)
    if (route.chapter) search.set('chapter', route.chapter)
    return search.toString()
  }, [route.q, route.category, route.chapter, route.sort])

  /* ---------- 目录加载 ---------- */
  const loadStats = useCallback(() => {
    fetch('/api/catalog/stats').then((response) => response.json()).then((result) => setStats(result.data)).catch(console.error)
  }, [])

  useEffect(() => {
    fetch('/api/categories').then((response) => response.json()).then((result) => setCategories(result.data)).catch(console.error)
    loadStats()
  }, [loadStats])

  const loadFirst = useCallback((signal?: AbortSignal) => {
    fetchPage(params, 1, signal)
      .then(({ data, meta }) => setListing({ key: params, entries: data, meta, page: 1 }))
      .catch((error) => {
        if (error.name === 'AbortError') return
        console.error(error)
        setListing({ key: params, entries: [], page: 0, failed: true })
      })
  }, [params])

  useEffect(() => {
    const controller = new AbortController()
    loadFirst(controller.signal)
    return () => controller.abort()
  }, [loadFirst])

  const pending = listing.key !== params
  const hasMore = !pending && listing.page < (listing.meta?.pages || 0)

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore) return
    setLoadingMore(true)
    const page = listing.page + 1
    fetchPage(params, page)
      .then(({ data, meta }) => setListing((current) =>
        current.key === params && current.page === page - 1 ? { ...current, entries: [...current.entries, ...data], meta, page } : current))
      .catch(console.error)
      .finally(() => setLoadingMore(false))
  }, [hasMore, loadingMore, listing.page, params])

  useEffect(() => {
    if (!sentinel.current || !hasMore) return
    const observer = new IntersectionObserver(([item]) => { if (item.isIntersecting) loadMore() }, { rootMargin: '900px 0px' })
    observer.observe(sentinel.current)
    return () => observer.disconnect()
  }, [hasMore, loadMore])

  /* ---------- 搜索与筛选 ---------- */
  useEffect(() => { setDraft(route.q) }, [route.q])

  const commitSearch = useCallback((value: string) => {
    const q = value.trim()
    if (q === route.q) return
    window.scrollTo(0, 0)
    // 新开始一次搜索时先查全部，再用分类标签缩小范围
    navigate(route.q ? { q } : { q, category: 'all', chapter: '' }, true)
  }, [navigate, route.q])

  useEffect(() => {
    if (composing.current) return
    const timer = window.setTimeout(() => commitSearch(draft), 220)
    return () => window.clearTimeout(timer)
  }, [draft, commitSearch])

  const choose = (category: string, chapter = '') => {
    window.scrollTo(0, 0)
    navigate({ category, chapter })
  }

  useEffect(() => {
    const row = chipRow.current
    const chip = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && chip) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2
  }, [route.category, categories])

  /* ---------- 详情与关于 ---------- */
  const overlay = Boolean(route.id || route.about)
  const lastOpened = useRef('')
  useEffect(() => {
    // 锁住背景滚动，并补上滚动条的宽度，避免背景横向跳动
    if (overlay && !document.body.classList.contains('has-overlay')) {
      document.body.style.paddingRight = `${window.innerWidth - document.documentElement.clientWidth}px`
    } else if (!overlay) document.body.style.paddingRight = ''
    document.body.classList.toggle('has-overlay', overlay)
    if (route.id) lastOpened.current = route.id
    else if (lastOpened.current) {
      // 在详情里翻过几味再回来，让最后看的那张卡片留在视野里
      const card = document.querySelector<HTMLElement>(`[data-entry="${CSS.escape(lastOpened.current)}"]`)
      card?.focus({ preventScroll: true })
      card?.scrollIntoView({ block: 'nearest' })
      lastOpened.current = ''
    }
  }, [overlay, route.id])

  const openEntry = useCallback((id: string) => navigate({ id }), [navigate])
  const stepEntry = useCallback((id: string) => navigate({ id }, true), [navigate])
  const position = route.id ? listing.entries.findIndex((entry) => entry.id === route.id) : -1
  const listNeighbors = useMemo(
    () => position < 0 ? undefined : { prev: listing.entries[position - 1], next: listing.entries[position + 1] },
    [position, listing.entries],
  )
  useEffect(() => {
    if (position >= 0 && position >= listing.entries.length - 3) loadMore()
  }, [position, listing.entries.length, loadMore])

  const openRandom = () => {
    const page = 1 + Math.floor(Math.random() * stats.total)
    fetch(`/api/catalog?limit=1&page=${page}`)
      .then((response) => response.json())
      .then((result) => { if (result.data[0]) openEntry(result.data[0].id) })
      .catch(console.error)
  }

  /* ---------- 图像工坊（仅本地） ---------- */
  const loadedPages = useRef(1)
  loadedPages.current = Math.max(1, listing.page)
  const reloadLoaded = useCallback(() => {
    loadStats()
    Promise.all(Array.from({ length: loadedPages.current }, (_, index) => fetchPage(params, index + 1)))
      .then((pages) => setListing((current) => current.key === params
        ? { key: params, entries: pages.flatMap((page) => page.data), meta: pages[0].meta, page: pages.length }
        : current))
      .catch(console.error)
  }, [params, loadStats])
  const generation = useGeneration(workshopAvailable && workshopOpen, reloadLoaded)
  const missing = listing.entries.filter((entry) => !cardImage(entry.media)).map((entry) => entry.id)

  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name || ''
  const meta = listing.meta
  const counts = meta?.counts
  const chapters = route.category !== 'all' && meta && !pending ? meta.chapters : []
  const chapterRow = chapters.length > 1 || route.chapter ? chapters : []

  return (
    <>
      <div className="page" inert={overlay}>
        <header className="site-header">
          <button className="brand" onClick={() => { setDraft(''); window.scrollTo(0, 0); navigate({ q: '', category: 'all', chapter: '' }) }} aria-label="本草万象，回到全部">
            <span className="brand-seal" aria-hidden="true"><b>本</b><b>草</b></span>
            <span className="brand-name">本草万象</span>
          </button>
          <div className="search-box" role="search">
            <Search size={18} aria-hidden="true" />
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onCompositionStart={() => { composing.current = true }}
              onCompositionEnd={(event) => { composing.current = false; commitSearch(event.currentTarget.value) }}
              onKeyDown={(event) => { if (event.key === 'Enter' && !composing.current) commitSearch(draft) }}
              placeholder="药名、别名或主治，如“鬼盖”“咳嗽”"
              aria-label="搜索本草"
              enterKeyHint="search"
            />
            {draft && <button aria-label="清空搜索" onClick={() => { setDraft(''); commitSearch('') }}><X size={16} /></button>}
          </div>
          <div className="header-links">
            <button onClick={openRandom} aria-label="随机一味"><Shuffle size={16} /><span>随机一味</span></button>
            <button onClick={() => navigate({ about: true })} aria-label="关于"><Info size={16} /><span>关于</span></button>
          </div>
        </header>

        <div className="filter-bar">
          <div className="chip-row" ref={chipRow} role="group" aria-label="按部筛选">
            <button aria-pressed={route.category === 'all'} onClick={() => choose('all')}>
              全部<small>{formatNumber(meta?.all ?? stats.total)}</small>
            </button>
            {categories.map((category) => {
              const count = counts ? counts[category.id] || 0 : category.count
              return (
                <button
                  key={category.id}
                  title={category.note}
                  className={count ? '' : 'is-zero'}
                  aria-pressed={route.category === category.id}
                  onClick={() => choose(category.id)}
                >
                  {shortName(category.name)}<small>{count}</small>
                </button>
              )
            })}
          </div>
        </div>

        <main className="atlas">
          <div className="atlas-summary">
            <div className="chapter-row" role="group" aria-label="按类筛选">
              {chapterRow.length ? (
                <>
                  <button aria-pressed={!route.chapter} onClick={() => choose(route.category)}>全部{categoryName(route.category)}</button>
                  {chapterRow.map((chapter) => (
                    <button key={chapter.id} title={chapter.id} aria-pressed={route.chapter === chapter.id} onClick={() => choose(route.category, chapter.id)}>
                      {chapter.label}<small>{chapter.count}</small>
                    </button>
                  ))}
                </>
              ) : (
                <h1>{route.q ? <>“{route.q}”<small>{meta && !pending ? `共 ${formatNumber(meta.total)} 味` : '正在翻检……'}</small></> : route.category === 'all' ? '循纲阅万物，按目识本草' : categoryName(route.category)}</h1>
              )}
            </div>
            <div className="summary-tools">
              <div className="sort-switch" role="group" aria-label="排序">
                <button aria-pressed={route.sort === 'original'} onClick={() => navigate({ sort: 'original' }, true)}>{route.q ? '相关度' : '原著次序'}</button>
                <button aria-pressed={route.sort === 'name'} onClick={() => navigate({ sort: 'name' }, true)}>拼音</button>
              </div>
              {workshopAvailable && (
                <button className="workshop-toggle" aria-pressed={workshopOpen} onClick={() => setWorkshopOpen((value) => !value)} title="图像生成与复核，仅本地可见">
                  <Wrench size={14} /> 图像工坊
                </button>
              )}
            </div>
          </div>

          {workshopAvailable && workshopOpen && (
            <Workshop job={generation.job} stats={stats} missing={missing} onStart={generation.start} onStop={generation.stop} />
          )}

          {listing.entries.length ? (
            <ul className={`specimen-grid${pending ? ' is-loading' : ''}`}>
              {listing.entries.map((entry) => (
                <li className="specimen" key={entry.id}>
                  <Card entry={entry} query={route.q} onOpen={openEntry} />
                  {workshopAvailable && workshopOpen && (
                    <div className="specimen-tools">
                      <span className={`status-chip status-chip-${entry.media.status}`}>
                        {{ matched: '已核验', review: '待复核', missing: '缺图', pending: '待处理' }[entry.media.status]}
                      </span>
                      <button disabled={generation.job.status === 'running'} onClick={() => generation.start([entry.id], isGeneratedMedia(entry.media))}>
                        {isGeneratedMedia(entry.media) ? '重新生成' : '生成'}
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : pending ? (
            <div className="state-block"><Leaf className="loading-leaf" /> 正在翻阅本草……</div>
          ) : listing.failed ? (
            <div className="state-block"><strong>目录没有加载出来</strong><button className="link-button" onClick={() => loadFirst()}>再试一次</button></div>
          ) : (
            <div className="state-block">
              <strong>{route.category === 'all' ? '没有找到相符的本草' : `${categoryName(route.category)}里没有相符的本草`}</strong>
              {meta?.all
                ? <button className="link-button" onClick={() => choose('all')}>在全部十六部中有 {formatNumber(meta.all)} 味，去看看</button>
                : <span>换个说法试试，比如只留病症或药名的关键字。</span>}
            </div>
          )}

          <div className="list-end" ref={sentinel}>
            {hasMore
              ? <button className="link-button" onClick={loadMore}><LoaderCircle className="spin" size={16} /> 继续加载</button>
              : !pending && listing.entries.length > 0 && <span>共 {formatNumber(listing.entries.length)} 味，已到底</span>}
          </div>
        </main>
      </div>

      {route.id && (
        <Detail
          id={route.id}
          entry={position >= 0 ? listing.entries[position] : undefined}
          listNeighbors={listNeighbors}
          categoryName={categoryName}
          onClose={closeOverlay}
          onStep={stepEntry}
        />
      )}
      {route.about && !route.id && <About total={stats.total} onClose={closeOverlay} />}
    </>
  )
}
