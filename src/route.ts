import { useCallback, useEffect, useState } from 'react'

/** 页面状态全部写进网址：刷新、分享、浏览器返回都能回到同一处。 */
export type Route = {
  q: string
  category: string
  chapter: string
  sort: 'original' | 'name'
  /** 打开的条目 */
  id: string
  about: boolean
}

const readRoute = (): Route => {
  const params = new URLSearchParams(window.location.search)
  return {
    q: params.get('q') || '',
    category: params.get('category') || 'all',
    chapter: params.get('chapter') || '',
    sort: params.get('sort') === 'name' ? 'name' : 'original',
    id: params.get('id') || '',
    about: params.has('about'),
  }
}

const formatRoute = (route: Route) => {
  const params = new URLSearchParams()
  if (route.q) params.set('q', route.q)
  if (route.category !== 'all') params.set('category', route.category)
  if (route.chapter) params.set('chapter', route.chapter)
  if (route.sort !== 'original') params.set('sort', route.sort)
  if (route.id) params.set('id', route.id)
  if (route.about) params.set('about', '')
  const search = params.toString().replace(/about=$/, 'about')
  return `${window.location.pathname}${search ? `?${search}` : ''}`
}

export const useRoute = () => {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    const onPopState = () => setRoute(readRoute())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  const navigate = useCallback((patch: Partial<Route>, replace = false) => {
    const next = { ...readRoute(), ...patch }
    const overlay = Boolean(next.id || next.about)
    // overlay 标记：这一层是从列表里点开的，关闭时可以直接后退
    if (replace) window.history.replaceState(overlay ? window.history.state : null, '', formatRoute(next))
    else window.history.pushState(overlay ? { overlay: true } : null, '', formatRoute(next))
    setRoute(next)
  }, [])

  const closeOverlay = useCallback(() => {
    if (window.history.state?.overlay) window.history.back()
    else navigate({ id: '', about: false }, true)
  }, [navigate])

  return { route, navigate, closeOverlay }
}
