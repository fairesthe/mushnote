import { PluginKey, CMStateEffect } from './rich/tiptap.bundle.js'

// dom elements for editor --------------------
export const editorcontainer = document.getElementById('editor-container')
export const emptystate = document.getElementById('empty-state')
export const editortoolbar = document.getElementById('editor-toolbar')
export const tiptapeditorcontainer = document.getElementById('tiptap-editor')
export const plaineditorwrap = document.getElementById('plain-editor-wrap')
export const codemirroreditor = document.getElementById('codemirror-editor')
export const noteeditor = document.getElementById('note-editor')
export const editorbackdrop = document.getElementById('editor-backdrop')
export const imageviewercontainer = document.getElementById('image-viewer-container')
export const imageviewerimg = document.getElementById('image-viewer-img')
export const imageviewermeta = document.getElementById('image-viewer-meta')
export const mediavieweraudiowrap = document.getElementById('media-viewer-audio-wrap')
export const mediaviewerart = document.getElementById('media-viewer-art')
export const mediavieweraudio = document.getElementById('media-viewer-audio')
export const mediaviewervideo = document.getElementById('media-viewer-video')
export const mediaviewerpdf = document.getElementById('media-viewer-pdf')
export const mediaviewerfile = document.getElementById('media-viewer-file')
export const mediaviewerfilename = document.getElementById('media-viewer-file-name')
export const binaryfiletoolbar = document.getElementById('binary-file-toolbar')

export const btnfiledownload = document.getElementById('btn-file-download')

// plugin keys and effects --------------------
export const setflasheffect = CMStateEffect.define()
export const clearflasheffect = CMStateEffect.define()
export const remotecursormap = new Map()
export const editorcursors = document.getElementById('editor-cursors')
export const editorcursorscontent = document.getElementById('editor-cursors-content')
export const editorbodyel = () => editorcursors?.closest('.editor-body') || document.querySelector('.editor-body')
export const editorwordcount = document.getElementById('editor-word-count')

const selectionicon = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3h2M7 3h2M11 3h2M13 5v2M13 9v2M13 13h-2M9 13H7M5 13H3M3 11V9M3 7V5"/><path d="M5.5 6.5h5M5.5 9.5h3.5"/></svg>'

export function updatewordcount(text) {
  if (!editorwordcount) return
  let raw = ''
  let isselection = false

  if (ed.tiptapinstance && !tiptapeditorcontainer?.classList.contains('hidden')) {
    const { from, to, empty } = ed.tiptapinstance.state.selection
    if (!empty) {
      isselection = true
      raw = ed.tiptapinstance.state.doc.textBetween(from, to, ' ')
    } else {
      raw = text !== undefined ? text : ed.tiptapinstance.getText()
    }
  } else if (ed.cmview && !codemirroreditor?.classList.contains('hidden')) {
    const selected = ed.cmview.state.selection.ranges.filter((r) => !r.empty)
    if (selected.length > 0) {
      isselection = true
      raw = selected.map((r) => ed.cmview.state.sliceDoc(r.from, r.to)).join(' ')
    } else {
      raw = text !== undefined ? text : ed.cmview.state.doc.toString()
    }
  } else if (noteeditor && !noteeditor.classList.contains('hidden')) {
    const start = noteeditor.selectionStart
    const end = noteeditor.selectionEnd
    if (start !== end) {
      isselection = true
      raw = noteeditor.value.slice(start, end)
    } else {
      raw = text !== undefined ? text : noteeditor.value
    }
  } else if (text !== undefined) {
    raw = text
  }

  const trimmed = String(raw || '').trim()
  const count = trimmed ? trimmed.split(/\s+/).length : 0
  const charcount = String(raw || '').length
  const label = count === 1 ? '1 word' : `${count} words`
  const charlabel = charcount === 1 ? '1 character' : `${charcount} characters`
  editorwordcount.dataset.tip = charlabel
  editorwordcount.removeAttribute('title')
  editorwordcount.innerHTML = isselection ? `${selectionicon}<span>${label}</span>` : label
}
export const flashpluginkey = new PluginKey('flashhighlight')
export const pinpluginkey = new PluginKey('pinnedselection')
export const remoteselectionpluginkey = new PluginKey('remoteselection')
export const mobileselectionpluginkey = new PluginKey('mobileselection')
export const setremoteselectioneffect = CMStateEffect.define()
export const setpineffect = CMStateEffect.define()
export const clearpineffect = CMStateEffect.define()

// mutable editor state shared across modules --------------------
export const ed = {
  mediaplayernoteid: null,
  mediaplayerkind: null,
  isfiledownloadbound: false,
  tiptapinstance: null,
  cmview: null,
  cmlanguagecompartment: null,
  cmflashtimeout: null,
  collabprovider: null,
  // which editor is bound to the live yjs doc right now, rich or text or null
  collabbound: null,
  cmcollabcompartment: null,
  cmhistorycompartment: null,
  cmlockcompartment: null,
  cmundomanager: null,
  collablocktimer: null,
  fallbackedit: false,
  spotseentimer: null,
  savetimer: null,
  cursortimer: null,
  lastcursorpayload: null,
  istoolbarbound: false,
  isplainbound: false,
  flashtimeout: null,
  plainflashtimeout: null,
  isremoteapplying: false,
  draggedimagenodepos: null,
  pinnedselection: null,
  iseditorpinbound: false,
  // keep cm selection pin across right click caret move --------------------
  cmkeepselectionpin: false
}
