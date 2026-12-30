import type { CatalogMedia } from './types'

export const isGeneratedMedia = (media: CatalogMedia) =>
  media.provider === 'Google Gemini API / Nano Banana 2 Lite'
  || Boolean(media.generatedBy)
  || Boolean(media.rawUrl)
  || Boolean(media.thumbnailUrl?.includes('/generated-herbs/'))

/** Wikimedia 缩略图换成指定宽度（只改 /thumb/ 路径；原图链接保持不变）。 */
const sizedThumb = (url: string | undefined, width: number) =>
  url?.replace(/(\/thumb\/.+\/)\d+px-([^/?]+)(\?.*)?$/, `$1${width}px-$2`)

/** 卡片用小图：生成图走 640px WebP，开放图库走 500px 缩略图；详情页才加载原图。 */
export const cardImage = (media: CatalogMedia) =>
  (media.thumbnailUrl?.includes('/generated-herbs/thumb/') ? media.thumbnailUrl : media.rawUrl) || sizedThumb(media.thumbnailUrl, 500)
export const detailImage = (media: CatalogMedia) => media.rawUrl || sizedThumb(media.thumbnailUrl, 960) || media.imageUrl

/** “蘖米（粟芽、谷芽、麦芽）” → 主名 + 小字补注 */
export const splitName = (name: string) => {
  const match = /^(.+?)[（(](.+)[）)]$/.exec(name)
  return match ? { main: match[1], aside: match[2] } : { main: name, aside: '' }
}
