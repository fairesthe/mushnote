import { api } from '../core/api.js'
import { initspellcheckdisabled } from '../core/spellcheck.js'
import { pickworkspacepath, initmobilekeyboard, ismobiledevice } from '../core/mobile.js'

initspellcheckdisabled()
initmobilekeyboard()

// register service worker for pwa installability --------------------
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

// login page state and elements --------------------
let selecteduser = null

const userslist = document.getElementById('users-list')

// password dialog elements --------------------
const passworddialog = document.getElementById('password-dialog')
const dialogavatar = document.getElementById('dialog-avatar')
const dialogusername = document.getElementById('dialog-user-name')
const dialogsubtext = document.getElementById('dialog-subtext')
const passwordform = document.getElementById('password-form')
const pwdlabel = document.getElementById('pwd-label')
const pwdinput = document.getElementById('pwd-input')
const confirmgroup = document.getElementById('confirm-group')
const pwdconfirminput = document.getElementById('pwd-confirm-input')
const errormsg = document.getElementById('error-message')
const btncancel = document.getElementById('btn-cancel')

// check active session on load --------------------
async function checkauth() {
  const urlparams = new URLSearchParams(window.location.search)
  if (urlparams.get('logout') === 'true') {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } catch {}
    window.history.replaceState({}, '', '/')
    loadusers()
    return
  }

  try {
    const res = await api('/api/auth/me')
    if (res && res.user) {
      window.location.replace(pickworkspacepath())
      return
    }
  } catch {}

  loadusers()
}

// load user list for login view --------------------
async function loadusers() {
  try {
    const data = await api('/api/auth/users')
    if (!userslist) return
    userslist.innerHTML = ''

    // only show human users eligible for login --------------------
    const loginusers = data.users.filter(u => u.can_login && !u.bot)

    for (const user of loginusers) {
      const card = document.createElement('div')
      card.className = 'user-card'

      const statuslabel = user.has_auth ? 'tap to log in' : 'set up password'

      const badges = []
      if (user.admin) {
        badges.push('<div class="user-badge admin">admin</div>')
      }

      card.innerHTML = `
        <div class="user-avatar-wrap">
          <img class="user-avatar-img" src="${user.avatar}" alt="${user.name}">
        </div>
        <div class="user-meta">
          <div class="user-name">${user.name}</div>
          <div class="user-subtext">${statuslabel}</div>
        </div>
        ${badges.join('')}
      `

      // clicking card prompts password --------------------
      const handletrigger = (e) => {
        e.preventDefault()
        openpassworddialog(user)
      }
      card.addEventListener('touchend', handletrigger)
      card.addEventListener('click', handletrigger)

      userslist.appendChild(card)
    }
  } catch (err) {
    console.error('failed to load users', err)
  }
}

// open password dialog for selected user --------------------
function openpassworddialog(user) {
  selecteduser = user
  errormsg.textContent = ''
  errormsg.classList.add('hidden')
  passwordform.reset()

  dialogavatar.src = user.avatar
  dialogusername.textContent = user.name

  if (user.has_auth) {
    dialogsubtext.textContent = 'enter password to continue'
    pwdlabel.textContent = 'password'
    confirmgroup.classList.add('hidden')
    pwdconfirminput.required = false
  } else {
    dialogsubtext.textContent = 'first login - set your password'
    pwdlabel.textContent = 'create password'
    confirmgroup.classList.remove('hidden')
    pwdconfirminput.required = true
  }

  document.body.classList.add('dialog-open')
  passworddialog.classList.remove('hidden')
  window.scrollTo(0, 0)
  // immediate focus during the touch interaction avoids safari auto pan --------------------
  if (pwdinput) {
    try {
      pwdinput.focus({ preventScroll: true })
    } catch {}
  }
}

// close password dialog --------------------
function closepassworddialog() {
  if (pwdinput) pwdinput.blur()
  if (pwdconfirminput) pwdconfirminput.blur()
  passworddialog.classList.add('hidden')
  document.body.classList.remove('dialog-open')
  selecteduser = null
  window.scrollTo(0, 0)
  void document.body.offsetHeight
}

if (btncancel) {
  btncancel.addEventListener('click', closepassworddialog)
}

if (passworddialog) {
  passworddialog.addEventListener('click', (e) => {
    if (e.target === passworddialog) {
      closepassworddialog()
    }
  })
}

// handle password submit --------------------
if (passwordform) {
  passwordform.addEventListener('submit', async (e) => {
    e.preventDefault()
    errormsg.textContent = ''
    errormsg.classList.add('hidden')

    if (!selecteduser) return

    const password = pwdinput.value
    const issetup = !selecteduser.has_auth

    if (issetup) {
      const confirm = pwdconfirminput.value
      if (password !== confirm) {
        errormsg.textContent = 'passwords do not match'
        errormsg.classList.remove('hidden')
        return
      }
    }

    const endpoint = issetup ? '/api/auth/setup-password' : '/api/auth/login'

    try {
      await api(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          user_id: selecteduser.id,
          password
        })
      })

      window.location.replace(pickworkspacepath())
    } catch (err) {
      errormsg.textContent = err.message || 'login failed'
      errormsg.classList.remove('hidden')
    }
  })
}

// boot login screen --------------------
if (ismobiledevice()) {
  checkauth()
  initpwainstall()
} else {
  initdesktopgate()
}

// dismiss loading screen once login screen elements populate --------------------
window.addEventListener('load', () => {
  dismissloadingscreen()
})

function dismissloadingscreen() {
  const loader = document.getElementById('app-loading-screen')
  if (!loader) return
  requestAnimationFrame(() => {
    loader.classList.add('is-loaded')
    setTimeout(() => {
      loader.remove()
    }, 320)
  })
}

// pwa install banner and instructions sheet --------------------
function initpwainstall() {
  const ismobile = ismobiledevice()
  const isstandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
  if (!ismobile || isstandalone) return

  const dismissed = sessionStorage.getItem('mushnote_pwa_dismissed')
  if (dismissed === 'true') return

  const banner = document.getElementById('pwa-install-banner')
  const btninstall = document.getElementById('btn-pwa-install')
  const btnclose = document.getElementById('btn-pwa-banner-close')
  const backdrop = document.getElementById('pwa-sheet-backdrop')
  const sheet = document.getElementById('pwa-instructions-sheet')
  const sheetbody = document.getElementById('pwa-sheet-body')
  const sheetsclose = document.getElementById('btn-pwa-sheet-close')
  if (!banner || !btninstall || !btnclose) return

  let deferredprompt = null
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredprompt = e
  })

  banner.classList.remove('hidden')

  btnclose.addEventListener('click', () => {
    banner.classList.add('hidden')
    sessionStorage.setItem('mushnote_pwa_dismissed', 'true')
  })

  function closesheet() {
    backdrop?.classList.add('hidden')
    sheet?.classList.add('hidden')
  }

  function opensheet() {
    const ua = navigator.userAgent || ''
    const isios = /iphone|ipad|ipod/i.test(ua)
    const issamsung = /samsungbrowser/i.test(ua)
    const ischrome = /chrome|crios/i.test(ua)

    let steps = []
    if (isios) {
      steps = [
        'tap the <strong>share button</strong> in safari (box with arrow pointing up)',
        'scroll down and tap <strong>add to home screen</strong>',
        'tap <strong>add</strong> on the top right to finish'
      ]
    } else if (issamsung) {
      steps = [
        'tap the <strong>menu icon</strong> (three lines or dots at bottom/top)',
        'tap <strong>add page to</strong> and select <strong>home screen</strong>',
        'confirm by tapping <strong>add / install</strong>'
      ]
    } else if (ischrome) {
      steps = [
        'tap the <strong>three dots menu</strong> on top right',
        'select <strong>install app</strong> or <strong>add to home screen</strong>',
        'confirm the installation prompt'
      ]
    } else {
      steps = [
        'open your browser <strong>menu / options</strong>',
        'select <strong>install app</strong> or <strong>add to home screen</strong>',
        'confirm installation'
      ]
    }

    if (sheetbody) {
      sheetbody.innerHTML = `
        <div class="pwa-step-list">
          ${steps.map((s, idx) => `
            <div class="pwa-step-item">
              <span class="pwa-step-num">${idx + 1}</span>
              <span class="pwa-step-text">${s}</span>
            </div>
          `).join('')}
        </div>
        <p class="pwa-sheet-hint">once installed mushnote runs in standalone full-screen mode</p>
      `
    }

    backdrop?.classList.remove('hidden')
    sheet?.classList.remove('hidden')
  }

  btninstall.addEventListener('click', async () => {
    if (deferredprompt) {
      deferredprompt.prompt()
      const choice = await deferredprompt.userChoice
      if (choice?.outcome === 'accepted') {
        banner.classList.add('hidden')
      }
      deferredprompt = null
    } else {
      opensheet()
    }
  })

  backdrop?.addEventListener('click', closesheet)
  sheetsclose?.addEventListener('click', closesheet)
}

// desktop extension gate and update setup page --------------------
function compareextversions(a, b) {
  const pa = String(a || '0').split('.').map((n) => parseInt(n, 10) || 0)
  const pb = String(b || '0').split('.').map((n) => parseInt(n, 10) || 0)
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0)
    if (diff !== 0) return diff
  }
  return 0
}

function initdesktopgate() {
  const picker = document.getElementById('user-picker')
  const gate = document.getElementById('desktop-ext-gate')
  const titleel = document.getElementById('ext-gate-title')
  const descel = document.getElementById('ext-gate-desc')
  const dlwrap = document.getElementById('btn-ext-download')
  const dlbtn = document.getElementById('btn-ext-download-text') || dlwrap
  const howtobtn = document.getElementById('btn-ext-howto')
  const howtoarrow = document.getElementById('ext-howto-arrow')
  const guidecard = document.getElementById('ext-guide-card')
  const guidestepnum = document.getElementById('ext-guide-step-num')
  const guidesteptext = document.getElementById('ext-guide-step-text')
  const guideimg = document.getElementById('ext-guide-img')
  const copyurlsteps = document.getElementById('ext-guide-copy-steps')
  const copyurlbtn = document.getElementById('btn-ext-copy-url')
  const modnel = document.getElementById('ext-guide-mod-n')
  const modvel = document.getElementById('ext-guide-mod-v')
  const enterkeyel = document.getElementById('ext-guide-enter-key')
  const urlpreviewel = document.getElementById('ext-guide-url-preview')
  const prevstepbtn = document.getElementById('btn-ext-prev')
  const nextstepbtn = document.getElementById('btn-ext-next')
  const continuebtn = document.getElementById('btn-ext-continue')
  const mobilepromo = document.getElementById('ext-mobile-promo')

  const isfirefox = /firefox/i.test(navigator.userAgent)
  const ismac = /mac/i.test(navigator.platform || navigator.userAgent)
  const extpageurl = isfirefox ? 'about:debugging#/runtime/this-firefox' : 'chrome://extensions'

  if (modnel) modnel.textContent = ismac ? '⌘' : 'CTRL'
  if (modvel) modvel.textContent = ismac ? '⌘' : 'CTRL'
  if (enterkeyel) enterkeyel.textContent = ismac ? 'Return' : 'Enter'
  if (urlpreviewel) urlpreviewel.textContent = extpageurl
  const isupdateview = new URLSearchParams(window.location.search).get('ext_update') === '1'
  let detected = false
  let installedversion = ''
  let latestversion = ''
  let guidestepidx = 0
  let guideopenwidth = window.innerWidth
  let guideopenheight = window.innerHeight

  const freshsteps = [
    { text: '(optional) click the "restore" button in the title bar to make the window smaller to ease installation', img: '/resources/instructions/chrome/step0.png' },
    { text: 'open download in downloads list', img: '/resources/instructions/chrome/step1.png' },
    { text: 'click extract all in file explorer (you may have to widen the window to see the button)', img: '/resources/instructions/chrome/step2.png' },
    { text: 'click browse in windows extract', img: '/resources/instructions/chrome/step3-a.png' },
    { text: 'click documents (or folder of choosing), then hit select folder', img: '/resources/instructions/chrome/step3-b.png' },
    { text: 'hit extract', img: '/resources/instructions/chrome/step3-c.png' },
    { text: 'navigate to your extensions page:', copyUrl: extpageurl },
    ...(isfirefox
      ? [
          { text: 'click "load temporary add-on..." (screenshot shows chrome)', img: '/resources/instructions/chrome/step6.png' },
          { text: 'navigate to documents (or wherever it was saved), open mushnote-extension, and select manifest.json (screenshot shows chrome)', img: '/resources/instructions/chrome/step7.png' }
        ]
      : [
          { text: 'ensure developer mode is ON', img: '/resources/instructions/chrome/step5.png' },
          { text: 'click "load unpacked"', img: '/resources/instructions/chrome/step6.png' },
          { text: 'navigate to documents (or wherever it was saved), click extracted mushnote-extension folder, click "select folder"', img: '/resources/instructions/chrome/step7.png' }
        ]),
    { text: 'mushnote is ready!', img: '/resources/productshot.png' }
  ]

  const updatesteps = [
    { text: '(optional) click the "restore" button in the title bar to make the window smaller to ease installation', img: '/resources/instructions/chrome/update/step0.png' },
    { text: 'open download in downloads list', img: '/resources/instructions/chrome/update/step1.png' },
    { text: 'click extract all in file explorer (you may have to widen the window to see the button)', img: '/resources/instructions/chrome/update/step2.png' },
    { text: 'click browse in windows extract', img: '/resources/instructions/chrome/update/step3-a.png' },
    { text: 'click documents (or folder where mushnote-extension is saved), then hit select folder', img: '/resources/instructions/chrome/update/step3-b.png' },
    { text: 'hit extract', img: '/resources/instructions/chrome/update/step3-c.png' },
    { text: 'click "replace the files in the destination"', img: '/resources/instructions/chrome/update/step3-d.png' },
    { text: 'navigate to your extensions page:', copyUrl: extpageurl },
    ...(isfirefox
      ? [
          { text: 'click the reload button on the mushnote add-on card (screenshot shows chrome)', img: '/resources/instructions/chrome/update/step6.png' }
        ]
      : [
          { text: 'ensure developer mode is ON', img: '/resources/instructions/chrome/update/step5.png' },
          { text: 'click the refresh button on the mushnote extension card', img: '/resources/instructions/chrome/update/step6.png' }
        ]),
    { text: 'mushnote is ready!', img: '/resources/productshot.png' }
  ]

  function isupdatemode() {
    const hasupdate = Boolean(installedversion && latestversion && compareextversions(latestversion, installedversion) > 0)
    return isupdateview || hasupdate
  }

  function getactivesteps() {
    return isupdatemode() ? updatesteps : freshsteps
  }

  function renderguidestep() {
    const steps = getactivesteps()
    if (guidestepidx >= steps.length) guidestepidx = steps.length - 1
    const step = steps[guidestepidx]
    if (!step) return
    if (guidestepnum) guidestepnum.textContent = `[${guidestepidx}/${steps.length - 1}]`
    if (guidesteptext) {
      guidesteptext.textContent = step.text
      guidesteptext.style.textAlign = step.copyUrl ? 'center' : ''
    }
    if (guideimg) {
      if (step.img) {
        guideimg.src = step.img
        guideimg.classList.remove('hidden')
      } else {
        guideimg.removeAttribute('src')
        guideimg.classList.add('hidden')
      }
    }
    if (copyurlsteps) {
      copyurlsteps.classList.toggle('hidden', !step.copyUrl)
      copyurlsteps.style.display = step.copyUrl ? 'flex' : 'none'
    }
    if (copyurlbtn && step.copyUrl) {
      copyurlbtn.textContent = 'copy url'
    }
    if (prevstepbtn) {
      prevstepbtn.disabled = guidestepidx === 0
      prevstepbtn.style.opacity = guidestepidx === 0 ? '0.45' : '1'
    }
    if (nextstepbtn) {
      nextstepbtn.textContent = guidestepidx === steps.length - 1 ? 'refresh page' : 'next step'
    }
  }

  function setguideopen(open) {
    guidecard?.classList.toggle('hidden', !open)
    dlwrap?.classList.toggle('hidden', open)
    descel?.classList.toggle('hidden', open || isupdatemode())
    mobilepromo?.classList.toggle('hidden', open)
    if (continuebtn) {
      continuebtn.classList.toggle('hidden', open || !isupdatemode())
    }
    if (howtoarrow) {
      howtoarrow.style.transform = open ? 'rotate(90deg)' : 'rotate(0deg)'
    }
  }

  function openguide(stepidx = 0) {
    const steps = getactivesteps()
    guidestepidx = Math.max(0, Math.min(steps.length - 1, stepidx))
    guideopenwidth = window.innerWidth
    guideopenheight = window.innerHeight
    renderguidestep()
    setguideopen(true)
  }

  window.addEventListener('resize', () => {
    if (!guidecard || guidecard.classList.contains('hidden') || guidestepidx !== 0) return
    if (window.innerWidth < guideopenwidth - 20 || window.innerHeight < guideopenheight - 20) {
      guidestepidx = 1
      renderguidestep()
    }
  })

  dlwrap?.addEventListener('click', () => {
    openguide(0)
  })

  howtobtn?.addEventListener('click', () => {
    if (guidecard?.classList.contains('hidden')) {
      openguide(guidestepidx)
    } else {
      setguideopen(false)
    }
  })

  prevstepbtn?.addEventListener('click', () => {
    if (guidestepidx > 0) {
      guidestepidx -= 1
      renderguidestep()
    }
  })

  nextstepbtn?.addEventListener('click', () => {
    const steps = getactivesteps()
    if (guidestepidx < steps.length - 1) {
      guidestepidx += 1
      renderguidestep()
    } else {
      window.location.reload()
    }
  })

  copyurlbtn?.addEventListener('click', async () => {
    const step = getactivesteps()[guidestepidx]
    if (!step?.copyUrl) return
    try {
      await navigator.clipboard.writeText(step.copyUrl)
      copyurlbtn.textContent = 'copied!'
      setTimeout(() => {
        if (getactivesteps()[guidestepidx]?.copyUrl) {
          copyurlbtn.textContent = 'copy url'
        }
      }, 1500)
    } catch {}
  })

  function rendergatecontent() {
    const hasupdate = Boolean(installedversion && latestversion && compareextversions(latestversion, installedversion) > 0)
    const showupdate = isupdateview || hasupdate

    if (titleel) {
      if (showupdate) {
        titleel.textContent = (installedversion && latestversion)
          ? `extension update available (v${installedversion} --> v${latestversion})`
          : 'extension update available'
      } else {
        titleel.textContent = isfirefox ? 'install the firefox extension' : 'install the chrome extension'
      }
    }

    const guideopen = Boolean(guidecard && !guidecard.classList.contains('hidden'))
    if (descel) {
      descel.classList.toggle('hidden', guideopen || showupdate)
      descel.textContent = 'mushnote on desktop runs through the browser extension for tab grouping, live web search, and page reading.'
    }

    if (dlbtn) {
      dlbtn.textContent = latestversion ? `download v${latestversion} (.zip)` : 'download extension (.zip)'
    }

    if (continuebtn) {
      continuebtn.classList.toggle('hidden', guideopen || !showupdate)
    }
  }

  function showgate() {
    rendergatecontent()
    picker?.classList.add('hidden')
    gate?.classList.remove('hidden')
  }

  function unlock() {
    if (detected) return
    detected = true
    gate?.classList.add('hidden')
    picker?.classList.remove('hidden')
    checkauth()
  }

  if (continuebtn) {
    continuebtn.addEventListener('click', () => {
      window.history.replaceState({}, '', '/')
      unlock()
    })
  }

  fetch('/api/extension/version', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data?.version) {
        latestversion = String(data.version)
        rendergatecontent()
      }
    })
    .catch(() => {})

  window.addEventListener('message', (e) => {
    if (e.source === window && e.data?.type === 'MUSHNOTE_EXT_READY') {
      installedversion = String(e.data.version || '')
      if (isupdateview) {
        showgate()
        return
      }
      unlock()
    }
  })

  if (isupdateview) {
    showgate()
  }

  window.postMessage({ type: 'MUSHNOTE_EXT_PING' }, '*')

  setTimeout(() => {
    if (!detected && !isupdateview) {
      showgate()
    }
  }, 250)
}
