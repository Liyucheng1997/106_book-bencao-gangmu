import { useEffect, useRef } from 'react'
import { ArrowRight, X } from 'lucide-react'

const layers = [
  ['释名', '名称源流'], ['集解', '产地形态'], ['修治', '炮制方法'], ['气味', '性味归属'],
  ['主治', '古籍记载'], ['发明', '医家阐发'], ['附方', '方剂辑录'],
]

export default function About({ total, onClose }: { total: number; onClose: () => void }) {
  const page = useRef<HTMLDivElement>(null)
  useEffect(() => {
    page.current?.focus({ preventScroll: true })
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="about" ref={page} tabIndex={-1} role="dialog" aria-modal="true" aria-label="关于本草万象">
      <button className="about-close" onClick={onClose}><X size={16} /> 关闭</button>
      <section className="hero">
        <div className="hero-grid-lines" />
        <div className="hero-copy">
          <div className="eyebrow"><span /> 东方博物学 · 数字再生</div>
          <h1>循纲阅万物<br /><em>按目识本草</em></h1>
          <p className="hero-lead">把五十二卷典籍，转译为一座可探索的数字本草园。由部入类、以图识药，在古老知识秩序中重新发现自然。</p>
          <button className="primary-button" onClick={onClose}>进入百草图鉴 <ArrowRight size={17} /></button>
          <dl className="hero-meta">
            <div><dt>卷典籍</dt><dd>52</dd></div>
            <div><dt>大部类</dt><dd>16</dd></div>
            <div><dt>正文主条目</dt><dd>{total.toLocaleString('zh-CN')}</dd></div>
          </dl>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="hero-frame"><img src={`${import.meta.env.BASE_URL}herbs/renshen.jpg`} alt="" /></div>
          <div className="hero-label">
            <span>草部 · 山草类</span>
            <strong>人参</strong>
            <i>Panax ginseng</i>
          </div>
          <div className="vertical-inscription">万物有名 · 百草有性</div>
        </div>
      </section>

      <section className="chronicle">
        <div className="chronicle-copy">
          <h2>不止是药书，<br />也是一部万物志</h2>
          <p>李时珍以“从微至巨、从贱至贵”的秩序统摄万物，分十六部、六十类。每个条目沿用“释名—集解—修治—气味—主治—发明—附方”的层次，既呈现形态，也保留古人理解、辨认与使用自然的路径。</p>
          <h3>数据说明</h3>
          <p>目录取自维基文库《本草纲目》正文二级主条目，共 {total.toLocaleString('zh-CN')} 条；常见的“1,892 种”还包含附属药物，统计口径不同。</p>
          <p>图上“摄”为 Wikimedia Commons 开放许可的实物照片，古今名物对应以考订为准；“绘”为依原典记述由 AI 生成的示意图，不能作为物种鉴定依据。白话译文与提要同为 AI 整理。</p>
          <p>内容仅用于文化展示，不构成医疗建议。</p>
        </div>
        <ol className="knowledge-stack">
          {layers.map(([title, note], index) => (
            <li key={title} style={{ '--index': index } as React.CSSProperties}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <strong>{title}</strong>
              <small>{note}</small>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
