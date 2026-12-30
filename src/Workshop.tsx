import { useCallback, useEffect, useState } from 'react'
import { Leaf, Sparkles } from 'lucide-react'
import type { CatalogStats, GenerationJob } from './types'

/** 图像工坊只在本地版提供；线上静态版（vite build --mode pages）不显示。 */
export const workshopAvailable = import.meta.env.MODE !== 'pages'

const formatUsd = (value?: number) => `$${(value || 0).toFixed(4)}`
const formatNumber = (value: number) => value.toLocaleString('zh-CN')

const idleJob: GenerationJob = {
  id: 'idle', status: 'idle', total: 0, completed: 0, succeeded: 0, failed: 0, reused: 0,
  model: 'gemini-3.1-flash-lite-image', mode: 'pending', overwrite: false,
  estimatedInputTokens: 0, estimatedImageTokens: 0, estimatedTotalTokens: 0,
  estimatedStandardUsd: 0, estimatedBatchUsd: 0, logs: [],
}

const statusTitles: Record<GenerationJob['status'], string> = {
  idle: '图像生成控制台', running: '正在生成本草图像', complete: '生成任务完成', failed: '生成任务异常', stopped: '生成已停止',
}

/** onProgress：每生成完一张时触发，用来刷新列表 */
export const useGeneration = (enabled: boolean, onProgress: () => void) => {
  const [job, setJob] = useState(idleJob)

  const refresh = useCallback(() => {
    fetch('/api/generation/status')
      .then((response) => response.json())
      .then((result) => setJob(result.data || idleJob))
      .catch((error) => console.error(error))
  }, [])

  useEffect(() => { if (enabled) refresh() }, [enabled, refresh])
  useEffect(() => {
    if (!enabled || job.status !== 'running') return
    const timer = window.setInterval(refresh, 1500)
    return () => window.clearInterval(timer)
  }, [enabled, job.status, refresh])
  useEffect(() => { if (job.completed > 0) onProgress() }, [job.id, job.completed, onProgress])

  const start = (ids: string[], overwrite: boolean) => {
    fetch('/api/generation/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'pending', limit: ids.length, concurrency: 1, overwrite, ids, style: 'labeled-note' }),
    })
      .then(async (response) => {
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || '生成任务启动失败')
        setJob(result.data)
      })
      .catch((error: Error) => setJob((current) => ({ ...current, status: 'failed', logs: [...current.logs, error.message].slice(-80) })))
  }

  const stop = () => {
    fetch('/api/generation/stop', { method: 'POST' })
      .then((response) => response.json())
      .then((result) => setJob(result.data || idleJob))
      .catch((error) => console.error(error))
  }

  return { job, start, stop }
}

type Props = {
  job: GenerationJob
  stats: CatalogStats
  missing: string[]
  onStart: (ids: string[], overwrite: boolean) => void
  onStop: () => void
}

export default function Workshop({ job, stats, missing, onStart, onStop }: Props) {
  const percent = job.total ? Math.round((job.completed / job.total) * 100) : 0
  const metrics: Array<[string, string]> = [
    [`${job.completed}/${job.total}`, `进度 ${percent}%`],
    [String(job.succeeded), '已替换'],
    [String(job.failed), '失败'],
    [formatNumber(job.totals?.estimatedTotalTokens || job.estimatedTotalTokens), '估算 token'],
    [formatUsd(job.totals?.standardUsd ?? job.estimatedStandardUsd), '标准估算'],
    [formatUsd(job.totals?.batchUsd ?? job.estimatedBatchUsd), '批量估算'],
  ]
  return (
    <div className="generation-console">
      <div className="generation-console-main">
        <div className="generation-title">
          <span><Sparkles size={14} /> Nano Banana 2 Lite</span>
          <strong>{statusTitles[job.status]}</strong>
        </div>
        <div className="generation-progress-line"><div style={{ width: `${percent}%` }} /></div>
        <div className="generation-metrics">
          {metrics.map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
        </div>
        <div className="generation-status-row">
          <span>{job.status === 'failed' && job.logs.length ? job.logs[job.logs.length - 1] : job.current ? `当前：${job.current.name}` : job.latest ? `最新：${job.latest.name}` : '等待启动'}</span>
          <span>已核验 {stats.matched} · 待复核 {stats.review} · 缺图 {stats.missing} · 未处理 {stats.pending}</span>
        </div>
      </div>
      <div className="generation-side">
        <div className="generation-preview">
          {job.latest?.imageUrl ? <img src={job.latest.imageUrl} alt={`${job.latest.name}生成图`} /> : <div><Leaf size={24} /><span>生成后显示最新图片</span></div>}
        </div>
        {job.status === 'running'
          ? <button className="generation-stop" onClick={onStop}>停止生成</button>
          : <button className="generation-start" disabled={!missing.length} onClick={() => onStart(missing, false)}>{missing.length ? `补全已加载的 ${missing.length} 张缺图` : '已加载条目均有图'}</button>}
      </div>
    </div>
  )
}
