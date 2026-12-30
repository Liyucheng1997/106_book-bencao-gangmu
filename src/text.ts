/** 正文排版：只调整分段与折叠，不改动文字。 */

const paragraphs = (text: string) => text.split(/\n+/).map((item) => item.trim()).filter(Boolean)

/** 译文常是一整段，按“某某说：”分开，便于阅读。 */
export const proseParagraphs = (text: string, translated: boolean) => {
  const parts = paragraphs(text)
  if (!translated) return parts
  return parts.flatMap((part) => part.split(/(?<=[。”）])(?=(?:《[^》]{1,10}》|[\u4e00-\u9fff]{2,4})说：)/))
}

export type Prescription = { title: string; body: string }
export type PrescriptionBlock = { heading?: string; note?: string; item?: Prescription }

const countLine = /^((?:原有)?(?:旧|新|附)[^。：︰]{0,20}。)\s*/

/** 附方拆成“主治病症 → 方子”。拆不出病症名的，取开头一句作标题。 */
export const prescriptionBlocks = (text: string, translated: boolean): PrescriptionBlock[] => {
  let parts = paragraphs(text)
  const blocks: PrescriptionBlock[] = []
  const count = countLine.exec(parts[0] || '')
  if (count) {
    blocks.push({ note: count[1] })
    parts[0] = parts[0].slice(count[0].length)
  }
  // 译文有三分之一没有分段：在出处或句号之后、下一个“病症：”之前断开
  if (translated && parts.length <= 2) {
    parts = parts.flatMap((part) =>
      part.split(/(?<=。|；|》）|方）)(?=[^。；：（）]{2,30}：)(?![^：]{0,14}(?:说|云|曰|道|载|注)：)/))
  }
  for (const part of parts.map((item) => item.trim()).filter(Boolean)) {
    if (part.length <= 8 && !/[。，：︰]/.test(part)) {
      blocks.push({ heading: part })
      continue
    }
    const titled = /^([^。︰：]{2,34})[︰：]\s*(.+)$/s.exec(part)
    if (titled && !/[曰云说]$/.test(titled[1])) blocks.push({ item: { title: titled[1], body: titled[2] } })
    else {
      const lead = /^[^。，；︰：]{2,18}/.exec(part)?.[0] || part.slice(0, 14)
      blocks.push({ item: { title: lead, body: part } })
    }
  }
  return blocks
}
