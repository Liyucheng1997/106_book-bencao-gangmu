import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, Leaf, LoaderCircle } from 'lucide-react'
import { chapterLabel, isSourceOnly, natureOf, sourceOf, usesOf } from '../shared/catalog'
import { detailImage, isGeneratedMedia, splitName } from './media'
import { prescriptionBlocks, proseParagraphs } from './text'
import type { CatalogDetail, CatalogDetailSection, CatalogEntry, EntryBrief } from './types'

type Language = 'modern' | 'original' | 'both'
const languages: Array<[Language, string]> = [['modern', '白话'], ['original', '原文'], ['both', '对照']]

const kindLabels: Record<string, string> = {
  names: '名称源流', form: '形态与产地', preparation: '采制方法', properties: '药性气味',
  uses: '主治记载', commentary: '历代阐发', prescriptions: '古方辑录',
}

const readLanguage = (): Language => {
  try {
    const saved = window.localStorage.getItem('bencao-language')
    return saved === 'original' || saved === 'both' ? saved : 'modern'
  } catch { return 'modern' }
}

const detailCache = new Map<string, Promise<CatalogDetail>>()
const loadDetail = (id: string) => {
  let pending = detailCache.get(id)
  if (!pending) {
    pending = fetch(`/api/catalog/${encodeURIComponent(id)}`).then(async (response) => {
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || '详情加载失败')
      return result.data as CatalogDetail
    })
    detailCache.set(id, pending)
    pending.catch(() => detailCache.delete(id))
  }
  return pending
}

function Prescriptions({ text, translated }: { text: string; translated: boolean }) {
  const list = useRef<HTMLDivElement>(null)
  const blocks = useMemo(() => prescriptionBlocks(text, translated), [text, translated])
  const count = blocks.filter((block) => block.item).length
  const toggleAll = () => {
    const items = [...(list.current?.querySelectorAll('details') || [])]
    const open = items.some((item) => !item.open)
    items.forEach((item) => { item.open = open })
  }
  return (
    <div className="rx-list" ref={list}>
      {count > 3 && <button className="link-button rx-toggle" onClick={toggleAll}>全部展开 / 收起</button>}
      {blocks.map((block, index) => {
        if (block.note) return <p className="rx-note" key={index}>{block.note}</p>
        if (block.heading) return <h4 key={index}>{block.heading}</h4>
        return (
          <details key={index} open={count <= 3}>
            <summary>{block.item!.title}</summary>
            <p>{block.item!.body}</p>
          </details>
        )
      })}
    </div>
  )
}

function SectionText({ section, translated }: { section: CatalogDetailSection; translated: boolean }) {
  const text = translated ? section.translation! : section.original
  if (section.kind === 'prescriptions') return <Prescriptions text={text} translated={translated} />
  return <>{proseParagraphs(text, translated).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</>
}

type Props = {
  id: string
  /** 列表里已有的条目，正文到达前先显示图和名称 */
  entry?: CatalogEntry
  /** 列表中的前后条目；不在列表里时用原著次序 */
  listNeighbors?: { prev?: EntryBrief; next?: EntryBrief }
  categoryName: (id: string) => string
  onClose: () => void
  onStep: (id: string) => void
}

export default function Detail({ id, entry, listNeighbors, categoryName, onClose, onStep }: Props) {
  const [loaded, setLoaded] = useState<{ id: string; detail?: CatalogDetail; error?: string }>()
  const [kind, setKind] = useState('')
  const [language, setLanguage] = useState(readLanguage)
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    let current = true
    panel.current?.scrollTo(0, 0)
    loadDetail(id)
      .then((detail) => { if (current) setLoaded({ id, detail }) })
      .catch((error: Error) => { if (current) setLoaded({ id, error: error.message }) })
    return () => { current = false }
  }, [id])

  const detail = loaded?.id === id ? loaded.detail : undefined
  const error = loaded?.id === id ? loaded.error : undefined
  const shown = entry || detail
  const name = shown && splitName(shown.name)
  const { prev, next } = listNeighbors || { prev: detail?.prev, next: detail?.next }

  useEffect(() => { panel.current?.focus({ preventScroll: true }) }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft' && prev) onStep(prev.id)
      if (event.key === 'ArrowRight' && next) onStep(next.id)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, onStep, prev, next])

  useEffect(() => {
    if (!shown) return
    const title = document.title
    document.title = `${shown.name} · 本草万象`
    return () => { document.title = title }
  }, [shown?.name])

  const chooseLanguage = (value: Language) => {
    setLanguage(value)
    try { window.localStorage.setItem('bencao-language', value) } catch { /* 隐私模式下忽略 */ }
  }

  const section = (value: string) => detail?.sections.find((item) => item.kind === value)
  // 没有内容、或释名里只有出处的栏目不占位置
  const sections = detail?.sections.filter((item) => item.original && !(item.kind === 'names' && isSourceOnly(item.original))) || []
  const active = sections.find((item) => item.kind === kind) || sections[0]
  const source = sourceOf(section('names')?.original)
  const nature = natureOf(section('properties')?.original)
  const uses = section('uses')
  const usesText = usesOf(language === 'original' ? uses?.original : uses?.translation || uses?.original)
  const image = shown && detailImage(shown.media)
  const drawn = shown && isGeneratedMedia(shown.media)

  const jumpTo = (value: string) => {
    setKind(value)
    panel.current?.querySelector('.detail-tabs')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  return (
    <div className="overlay" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <article className="detail" ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={shown ? `${shown.name}详情` : '本草详情'}>
        <nav className="detail-bar" aria-label="翻看">
          <button onClick={onClose}><ArrowLeft size={16} /> 返回图鉴</button>
          {(prev || next) && <span>
            <button disabled={!prev} onClick={() => prev && onStep(prev.id)} aria-label={prev ? `上一味：${prev.name}` : '没有上一味'}>
              <ChevronLeft size={16} /><em>{prev ? splitName(prev.name).main : '已是首条'}</em>
            </button>
            <button disabled={!next} onClick={() => next && onStep(next.id)} aria-label={next ? `下一味：${next.name}` : '没有下一味'}>
              <em>{next ? splitName(next.name).main : '已是末条'}</em><ChevronRight size={16} />
            </button>
          </span>}
        </nav>

        {shown && name && (
          <header className="detail-head">
            <figure className="detail-figure">
              <div className={`detail-image ${drawn ? 'is-drawing' : 'is-photo'}`} key={shown.id}>
                {image
                  ? <img src={image} alt={shown.name} referrerPolicy="no-referrer" />
                  : <span className="detail-image-empty"><Leaf size={36} strokeWidth={1} />暂无图像</span>}
              </div>
              <figcaption>
                {drawn ? '依原典记述绘制的示意图（AI 生成），非鉴定依据' : image && (
                  <>
                    {shown.media.identifiedAs && <>今考：{shown.media.identifiedAs}<br /></>}
                    摄影：{shown.media.artist ? `${shown.media.artist} · ` : ''}{shown.media.license || 'Wikimedia Commons'}
                    {shown.media.sourcePage && <> · <a href={shown.media.sourcePage} target="_blank" rel="noreferrer">来源</a></>}
                  </>
                )}
              </figcaption>
            </figure>
            <div className="detail-facts">
              <p className="detail-where">
                {categoryName(shown.category)}
                {shown.chapter !== categoryName(shown.category) && <> · {chapterLabel(shown.chapter)}</>}
                {source && <> · 始载{source.replace(/^宋/, '')}</>}
              </p>
              <h2>{name.main}{name.aside && <small>{name.aside}</small>}</h2>
              {detail?.summary && <p className="detail-summary">{detail.summary}</p>}
              <dl>
                {shown.aliases.length > 0 && <div><dt>别名</dt><dd>{shown.aliases.join('、')}</dd></div>}
                {nature && <div><dt>气味</dt><dd>{nature}</dd></div>}
                {usesText && <div><dt>主治</dt><dd>{usesText}{usesText.endsWith('……') && <button className="link-button" onClick={() => jumpTo('uses')}>看全文</button>}</dd></div>}
              </dl>
            </div>
          </header>
        )}

        {error ? (
          <div className="state-block">
            <strong>{error}</strong>
            {entry && <a className="link-button" href={`${entry.sourceUrl}#${entry.sourceAnchor}`} target="_blank" rel="noreferrer">到维基文库看原典 <ExternalLink size={13} /></a>}
          </div>
        ) : !detail ? (
          <div className="state-block"><LoaderCircle className="spin" size={24} /> 正在展开原典条目……</div>
        ) : (
          <>
            {active ? (
              <>
                <div className="detail-tabs">
                  <div className="tab-row" role="group" aria-label="栏目">
                    {sections.map((item) => (
                      <button key={item.kind} aria-pressed={item === active} onClick={() => setKind(item.kind)}>{item.title}</button>
                    ))}
                  </div>
                  <div className="language-switch" role="group" aria-label="文字">
                    {languages.map(([value, label]) => (
                      <button key={value} aria-pressed={language === value} onClick={() => chooseLanguage(value)}>{label}</button>
                    ))}
                  </div>
                </div>
                <section className="detail-body" key={`${id}-${active.kind}-${language}`}>
                  <h3>{active.title}<small>{kindLabels[active.kind]}</small></h3>
                  {language === 'both' && active.translation ? (
                    <div className="side-by-side">
                      <div><h5>原文</h5><SectionText section={active} translated={false} /></div>
                      <div className="is-modern"><h5>白话</h5><SectionText section={active} translated /></div>
                    </div>
                  ) : (
                    <>
                      {language !== 'original' && !active.translation && <p className="rx-note">此栏暂无白话译文，以下为原文。</p>}
                      <SectionText section={active} translated={language !== 'original' && Boolean(active.translation)} />
                    </>
                  )}
                </section>
              </>
            ) : <div className="state-block">原著此条仅存其名，未载其他内容。</div>}
            <footer className="detail-source">
              <span>原文出自维基文库《本草纲目》，白话与提要为 AI 整理，仅供阅读，不构成医疗建议。</span>
              <a href={detail.sourceUrl} target="_blank" rel="noreferrer">核对原文 <ExternalLink size={13} /></a>
            </footer>
          </>
        )}
      </article>
    </div>
  )
}
