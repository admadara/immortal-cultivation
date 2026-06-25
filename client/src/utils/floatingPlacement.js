/**
 * 视口内浮动层定位：上下翻转 + 水平贴边/居中，并计算箭头偏移
 */
export function computeFloatingPosition(anchorRect, tooltipW, tooltipH, options = {}) {
  const pad = options.padding ?? 8
  const gap = options.gap ?? 6
  const vw = window.innerWidth
  const vh = window.innerHeight

  let vertical = 'above'
  let top = anchorRect.top - tooltipH - gap

  if (top < pad) {
    vertical = 'below'
    top = anchorRect.bottom + gap
  }
  if (vertical === 'below' && top + tooltipH > vh - pad) {
    top = Math.max(pad, vh - tooltipH - pad)
  }
  if (vertical === 'above' && top < pad) {
    top = pad
  }

  const anchorCenterX = anchorRect.left + anchorRect.width / 2
  let left = anchorCenterX - tooltipW / 2
  let align = 'center'

  if (left < pad) {
    left = pad
    align = 'left'
  } else if (left + tooltipW > vw - pad) {
    left = vw - tooltipW - pad
    align = 'right'
  }

  const arrowX = Math.max(14, Math.min(tooltipW - 14, anchorCenterX - left))

  return { top, left, vertical, align, arrowX }
}
