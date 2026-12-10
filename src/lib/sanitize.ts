const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

// 转义 HTML 特殊字符，防止外部网页标题/域名在 ECharts Tooltip 中触发 XSS
export function escapeHtml(input: string): string {
  if (!input) return ''
  return input.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] || ch)
}

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/

// 安全序列化 CSV 单元格：防 Excel 公式注入并转义双引号
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '""'
  let str = String(value)
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`
  }
  return `"${str.replace(/"/g, '""')}"`
}

// 使用 Blob URL 安全下载文件，避免 data: URI 超过 2MB 被浏览器截断
export function downloadBlobFile(content: string, mimeType: string, filename: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
