import { Extension } from '@tiptap/core'
import { Plugin, PluginKey, NodeSelection, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

const svgeditorpluginkey = new PluginKey('svgeditorpreview')

export function formatsvgforpaste(source) {
  const body = String(source || '').replace(/\s+$/, '')
  if (!body.trim()) return ''
  return `\n\`\`\`svg\n${body}\n\`\`\`\n`
}

export function detectsvg(rawtext) {
  if (!rawtext || typeof rawtext !== 'string') return null
  const text = rawtext.trim()
  if (!text) return null

  const fenced = text.match(/^```\s*svg\s*\n([\s\S]*?)```\s*$/i)
  if (fenced) {
    const inner = fenced[1].replace(/\s+$/, '')
    if (inner.trim()) {
      return { source: inner }
    }
    return null
  }

  if (/^<svg[\s>][\s\S]*<\/svg>$/i.test(text)) {
    return { source: text }
  }

  return null
}

function hashsource(text) {
  let h = 0
  const s = String(text || '')
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0
  }
  return String(h)
}

function escapeforattr(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

// sanitize raw svg markup so unsafe scripts and external embeds are stripped --------------------
export function sanitizesvg(rawsource) {
  const trimmed = String(rawsource || '').trim()
  if (!trimmed || !/<svg[\s>]/i.test(trimmed)) return ''

  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(trimmed, 'image/svg+xml')
    if (doc.querySelector('parsererror')) return ''

    const root = doc.documentElement
    if (!root || root.tagName.toLowerCase() !== 'svg') return ''

    const blockedtags = new Set(['script', 'foreignobject', 'iframe', 'object', 'embed', 'link', 'meta', 'base'])
    const walk = (el) => {
      for (const child of [...el.children]) {
        const tag = child.tagName.toLowerCase()
        if (blockedtags.has(tag)) {
          child.remove()
          continue
        }
        if (tag === 'image') {
          const href = child.getAttribute('href') || child.getAttribute('xlink:href') || ''
          if (/^(https?:|\/\/|javascript:)/i.test(href.trim())) {
            child.remove()
            continue
          }
        }
        walk(child)
      }

      for (const attr of [...el.attributes]) {
        const name = attr.name.toLowerCase()
        const val = attr.value.trim()
        if (name.startsWith('on')) {
          el.removeAttribute(attr.name)
          continue
        }
        if ((name === 'href' || name === 'xlink:href' || name === 'src') && /^(javascript:|data:text\/html)/i.test(val)) {
          el.removeAttribute(attr.name)
        }
      }
    }

    walk(root)
    if (!root.getAttribute('viewBox')) {
      root.setAttribute('viewBox', '0 0 512 512')
    }
    root.removeAttribute('width')
    root.removeAttribute('height')
    root.style.width = '100%'
    root.style.height = 'auto'
    root.style.maxWidth = '100%'
    root.style.display = 'block'

    // swap canonical green accents to the active user accent color --------------------
    return new XMLSerializer()
      .serializeToString(root)
      .replace(/#10b981\b/gi, 'var(--accent-color, #10b981)')
      .replace(/#34d399\b/gi, 'color-mix(in srgb, var(--accent-color, #10b981) 70%, #ffffff)')
      .replace(/#059669\b/gi, 'color-mix(in srgb, var(--accent-color, #10b981) 70%, #000000)')
  } catch {
    return ''
  }
}

function storesvgsource(target, source) {
  const fig = target?.closest?.('.svg-figure')
  if (fig) fig.setAttribute('data-svg-source', source)
}

export function createsvgcopyactions(getsource, label = 'copy svg') {
  const actions = document.createElement('div')
  actions.className = 'chat-block-actions svg-block-actions'

  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'btn-copy-code'
  btn.title = label
  btn.innerHTML = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg> <span>${label}</span>`

  const defaulthtml = btn.innerHTML
  btn.addEventListener('click', async (e) => {
    e.stopPropagation()
    const raw = typeof getsource === 'function' ? getsource() : String(getsource || '')
    const text = formatsvgforpaste(raw) || raw
    try {
      await navigator.clipboard.writeText(text)
      btn.innerHTML = `<span class="copy-success-text">copied</span>`
      setTimeout(() => {
        btn.innerHTML = defaulthtml
      }, 1000)
    } catch (err) {
      console.error('failed to copy svg', err)
    }
  })

  actions.appendChild(btn)
  return actions
}

export function attachsvgcopyactions(root) {
  if (!root?.querySelectorAll) return
  root.querySelectorAll('.svg-figure.svg-block').forEach((fig) => {
    if (fig.dataset.hasCopy === '1') return
    if (fig.querySelector('.svg-visualizing')) return
    if (!fig.getAttribute('data-svg-source')?.trim()) return
    fig.dataset.hasCopy = '1'
    fig.appendChild(
      createsvgcopyactions(() => fig.getAttribute('data-svg-source') || '')
    )
  })
}

function rendersvgintotarget(target, source) {
  const trimmed = String(source || '').trim()
  if (!trimmed) {
    target.innerHTML = ''
    target.removeAttribute('data-svg-hash')
    storesvgsource(target, '')
    return
  }

  // show visualizing placeholder while svg block is still streaming --------------------
  if (!/<\/svg>\s*$/i.test(trimmed)) {
    target.innerHTML = '<div class="svg-visualizing"><img class="svg-visualizing-icon" src="/resources/icons/tools/chat-visualizing.png" alt=""><span>visualizing...</span></div>'
    target.removeAttribute('data-svg-hash')
    storesvgsource(target, '')
    return
  }

  const hash = hashsource(trimmed)
  if (target.getAttribute('data-svg-hash') === hash && target.querySelector('svg')) {
    return
  }

  const clean = sanitizesvg(trimmed)
  if (!clean) {
    target.innerHTML = '<div class="svg-error">invalid svg markup</div>'
    target.removeAttribute('data-svg-hash')
    storesvgsource(target, '')
    return
  }

  target.innerHTML = clean
  target.setAttribute('data-svg-hash', hash)
  storesvgsource(target, trimmed)
}

export function svgmarkdownplugin(md) {
  const defaultfence = md.renderer.rules.fence
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    const lang = String(token.info || '').trim().toLowerCase()
    if (lang === 'svg') {
      const source = String(token.content || '').trimEnd()
      const escaped = source
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
      return `<figure class="svg-figure svg-block" data-svg-source="${escapeforattr(source)}"><div class="svg-diagram" data-svg-pending="1">${escaped}</div></figure>`
    }
    if (defaultfence) {
      return defaultfence(tokens, idx, options, env, self)
    }
    return self.renderToken(tokens, idx, options)
  }
}

export function enhancesvginroot(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return
  const blocks = root.querySelectorAll('.svg-diagram[data-svg-pending="1"]')
  for (const el of blocks) {
    const source = el.textContent || ''
    el.removeAttribute('data-svg-pending')
    rendersvgintotarget(el, source)
  }
  attachsvgcopyactions(root)
}

function issvglang(language) {
  return String(language || '').trim().toLowerCase() === 'svg'
}

function issvgpreviewdom(node) {
  if (!node) return false
  const el = node.nodeType === 1 ? node : node.parentElement
  if (!el) return false
  return Boolean(
    el.classList?.contains('svg-editor-wrap')
    || el.classList?.contains('svg-editor-diagram')
    || el.classList?.contains('svg-block-actions')
    || el.closest?.('.svg-editor-wrap')
  )
}

function createsvgpreviewdom(source, hash) {
  const wrap = document.createElement('figure')
  wrap.className = 'svg-figure svg-editor-wrap'
  wrap.contentEditable = 'false'
  wrap.setAttribute('contenteditable', 'false')
  wrap.setAttribute('data-svg-preview', '1')
  wrap.setAttribute('data-svg-hash', hash)
  wrap.setAttribute('data-svg-source', escapeforattr(source))

  const shell = document.createElement('div')
  shell.className = 'svg-diagram-shell'
  const diagram = document.createElement('div')
  diagram.className = 'svg-editor-diagram'
  diagram.contentEditable = 'false'
  diagram.setAttribute('contenteditable', 'false')
  shell.appendChild(diagram)
  wrap.appendChild(shell)
  rendersvgintotarget(diagram, source)
  return wrap
}

function selectioncoverssvg(selection, pos, nodesize) {
  if (selection.empty) return false
  return selection.from < pos + nodesize && selection.to > pos
}

function buildsvgdecorations(state) {
  const out = []
  state.doc.descendants((node, pos) => {
    if (node.type.name !== 'codeBlock' || !issvglang(node.attrs.language)) return
    const source = node.textContent
    const hash = hashsource(source)
    const covered = selectioncoverssvg(state.selection, pos, node.nodeSize)
    out.push(Decoration.widget(pos, () => {
      const wrap = createsvgpreviewdom(source, hash)
      if (covered) wrap.classList.add('is-node-selected')
      return wrap
    }, {
      side: -1,
      key: `svg-${pos}-${hash}-${covered ? 'sel' : 'ok'}`,
      ignoreSelection: true,
      stopEvent: () => false
    }))
  })
  return DecorationSet.create(state.doc, out)
}

export const SvgExtension = Extension.create({
  name: 'svgDiagram',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: svgeditorpluginkey,
        state: {
          init: (_, state) => buildsvgdecorations(state),
          apply(tr, old, _oldstate, newstate) {
            if (!tr.docChanged && !tr.selectionSet) return old
            return buildsvgdecorations(newstate)
          }
        },
        props: {
          decorations(state) {
            return svgeditorpluginkey.getState(state)
          },
          ignoreMutation(mutation) {
            if (!mutation) return false
            if (mutation.type === 'childList') {
              const nodes = [...(mutation.addedNodes || []), ...(mutation.removedNodes || [])]
              if (nodes.some((n) => issvgpreviewdom(n))) return true
            }
            const t = mutation.target
            return issvgpreviewdom(t) || issvgpreviewdom(t?.parentElement)
          },
          transformPastedHTML(html) {
            return String(html || '')
              .replace(
                /<figure[^>]*data-svg-source="([^"]*)"[^>]*>[\s\S]*?<\/figure>/gi,
                (_, encoded) => {
                  let source = encoded
                  try {
                    source = encoded
                      .replace(/&quot;/g, '"')
                      .replace(/&#39;/g, "'")
                      .replace(/&amp;/g, '&')
                      .replace(/&lt;/g, '<')
                      .replace(/&gt;/g, '>')
                  } catch {}
                  const esc = String(source)
                    .replace(/&/g, '&amp;')
                    .replace(/</g, '&lt;')
                    .replace(/>/g, '&gt;')
                  return `<pre><code class="language-svg">${esc}</code></pre>`
                }
              )
              .replace(/<figure[^>]*svg-editor-wrap[\s\S]*?<\/figure>/gi, '')
              .replace(/copy svg/gi, '')
          },
        },
      }),
    ]
  },
})
