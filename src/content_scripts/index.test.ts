import { beforeEach, describe, expect, it, vi } from 'vitest'
import { messageType } from '../const'

type MessageListener = (request: unknown, sender: { id?: string }) => void

let listener: MessageListener | undefined

vi.mock('webextension-polyfill', () => ({
  default: {
    runtime: {
      id: 'test-ext-id',
      onMessage: {
        addListener: (fn: MessageListener) => {
          listener = fn
        },
      },
    },
    storage: {
      sync: {
        get: () => Promise.resolve({}),
      },
    },
  },
}))

await import('./index')

const triggerFormat = () => {
  listener?.({ type: messageType.format }, { id: 'test-ext-id' })
}

const triggerRevoke = () => {
  listener?.({ type: messageType.revoke }, { id: 'test-ext-id' })
}

beforeEach(() => {
  document.body.innerHTML = ''
})

describe('content script cross-tag Chinese quote formatting', () => {
  it('pairs quotes split across inline HTML tags such as links', () => {
    document.body.innerHTML =
      '<p>所谓“<a href="https://zh.wikipedia.org">马尔萨斯陷阱</a>”是指人口增长。</p>'
    triggerFormat()
    expect(document.body.querySelector('p')?.textContent).toBe(
      '所谓「马尔萨斯陷阱」是指人口增长。',
    )
  })

  it('pairs double and single quotes across nested inline tags', () => {
    document.body.innerHTML =
      '<p>引文“<span><b>内嵌‘短语’</b></span>”结束。</p>'
    triggerFormat()
    expect(document.body.querySelector('p')?.textContent).toBe(
      '引文「内嵌『短语』」结束。',
    )
  })

  it('isolates quote pairing per block container so an unclosed quote does not affect the next paragraph', () => {
    document.body.innerHTML =
      '<p>第一段“未闭合</p><p>第二段“<a href="#">正常</a>”结束。</p>'
    triggerFormat()
    const paragraphs = document.body.querySelectorAll('p')
    expect(paragraphs[0].textContent).toBe('第一段「未闭合')
    expect(paragraphs[1].textContent).toBe('第二段「正常」结束。')
  })

  it('restores original text when revoked', () => {
    document.body.innerHTML = '<p>所谓“<a href="#">词条</a>”解释。</p>'
    triggerFormat()
    expect(document.body.querySelector('p')?.textContent).toBe(
      '所谓「词条」解释。',
    )
    triggerRevoke()
    expect(document.body.querySelector('p')?.textContent).toBe(
      '所谓“词条”解释。',
    )
  })
})
