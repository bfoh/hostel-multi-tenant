/*!
 * Beddilo booking widget — puts a property's Beddilo booking page on its own website.
 *
 * Floating button (opens the booking in a panel):
 *   <script src="https://gh-hostels.com/widget.js" data-hostel="your-slug" defer></script>
 *
 * Inline (the booking form sits inside your page):
 *   <div id="booking-widget"></div>
 *   <script src="https://gh-hostels.com/widget.js" data-hostel="your-slug"
 *           data-mode="inline" data-target="#booking-widget" defer></script>
 *
 * Options: data-color="#0F766E" (button colour), data-label="Book a room",
 * data-room="<room type id>". Any element with data-beddilo-open opens the
 * booking panel too, and so does window.Beddilo.open().
 *
 * The form is the property's real booking page (/book/<slug>?embed=1), so
 * rooms, prices and payment are always the same as on Beddilo. Online
 * payment opens Paystack in the whole window.
 */
(function () {
  'use strict'

  var ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8"/><path d="M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/>' +
    '<path d="M12 4v6"/><path d="M2 18h20"/></svg>'

  var scripts = document.currentScript
    ? [document.currentScript]
    : document.querySelectorAll('script[data-hostel]')

  function start() { for (var i = 0; i < scripts.length; i++) setup(scripts[i]) }
  // Placed in <head> without defer, the page body doesn't exist yet.
  if (document.body) start()
  else document.addEventListener('DOMContentLoaded', start)

  function setup(script) {
    if (!script || script.getAttribute('data-beddilo-ready')) return
    script.setAttribute('data-beddilo-ready', '1')

    var slug = (script.getAttribute('data-hostel') || '').trim().toLowerCase()
    if (!/^[a-z0-9-]{1,100}$/.test(slug)) {
      warn('data-hostel must be your property\'s Beddilo name, e.g. data-hostel="my-hostel".')
      return
    }

    var origin = originOf(script.getAttribute('data-base-url')) || originOf(script.src) || 'https://gh-hostels.com'
    var mode = script.getAttribute('data-mode') === 'inline' ? 'inline' : 'floating'
    var color = safeColor(script.getAttribute('data-color')) || '#6240E3'
    var label = script.getAttribute('data-label') || 'Book a room'
    var room = script.getAttribute('data-room')
    var src = origin + '/book/' + slug + '?embed=1' + (room ? '&room=' + encodeURIComponent(room) : '')

    var frame = null

    function makeFrame(height) {
      var f = document.createElement('iframe')
      f.src = src
      f.title = 'Booking form'
      f.setAttribute('allow', 'payment')
      f.style.cssText = 'display:block;width:100%;border:0;background:#fff;color-scheme:light;height:' + height
      return f
    }

    window.addEventListener('message', function (e) {
      if (!frame || e.source !== frame.contentWindow || e.origin !== origin) return
      var d = e.data
      if (!d || d.source !== 'beddilo-widget') return

      if (d.type === 'height' && mode === 'inline' && typeof d.height === 'number') {
        frame.style.height = Math.max(320, Math.min(d.height, 20000)) + 'px'
      } else if (d.type === 'top' && mode === 'inline') {
        if (frame.getBoundingClientRect().top < 0) frame.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else if (d.type === 'pay' && isPaystack(d.url)) {
        window.location.href = d.url
      }
    })

    if (mode === 'inline') {
      var sel = script.getAttribute('data-target')
      var target = sel ? document.querySelector(sel) : null
      frame = makeFrame('720px')
      frame.setAttribute('loading', 'lazy')
      if (target) target.appendChild(frame)
      else script.parentNode.insertBefore(frame, script.nextSibling)
      return
    }

    // ── Floating button + panel ────────────────────────────────────────
    injectStyles()
    var overlay, panel, closeBtn, lastFocus

    var fab = document.createElement('button')
    fab.type = 'button'
    fab.className = 'bdw-fab'
    fab.style.background = color
    fab.innerHTML = ICON + '<span></span>'
    fab.lastChild.textContent = label
    fab.addEventListener('click', open)
    document.body.appendChild(fab)

    function open() {
      if (!overlay) {
        overlay = document.createElement('div')
        overlay.className = 'bdw-overlay'
        overlay.addEventListener('click', function (e) { if (e.target === overlay) close() })

        panel = document.createElement('div')
        panel.className = 'bdw-panel'
        panel.setAttribute('role', 'dialog')
        panel.setAttribute('aria-modal', 'true')
        panel.setAttribute('aria-label', label)

        closeBtn = document.createElement('button')
        closeBtn.type = 'button'
        closeBtn.className = 'bdw-close'
        closeBtn.setAttribute('aria-label', 'Close booking')
        closeBtn.innerHTML = '&times;'
        closeBtn.addEventListener('click', close)

        frame = makeFrame('100%')
        panel.appendChild(closeBtn)
        panel.appendChild(frame)
        overlay.appendChild(panel)
        document.body.appendChild(overlay)
      }
      lastFocus = document.activeElement
      overlay.style.display = 'flex'
      document.documentElement.classList.add('bdw-lock')
      document.addEventListener('keydown', onKey)
      closeBtn.focus()
    }

    function close() {
      if (!overlay) return
      overlay.style.display = 'none'
      document.documentElement.classList.remove('bdw-lock')
      document.removeEventListener('keydown', onKey)
      if (lastFocus && lastFocus.focus) lastFocus.focus()
    }

    function onKey(e) { if (e.key === 'Escape') close() }

    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-beddilo-open]') : null
      if (el) { e.preventDefault(); open() }
    })
    window.Beddilo = { open: open, close: close }
  }

  function originOf(url) {
    if (!url) return null
    try { var u = new URL(url, location.href); return /^https?:$/.test(u.protocol) ? u.origin : null } catch (e) { return null }
  }
  function isPaystack(url) {
    try { var u = new URL(url); return u.protocol === 'https:' && /(^|\.)paystack\.(com|co)$/.test(u.hostname) } catch (e) { return false }
  }
  function safeColor(c) {
    return c && /^#[0-9a-f]{3,8}$/i.test(c.trim()) ? c.trim() : null
  }
  function warn(msg) { if (window.console) console.warn('[Beddilo widget] ' + msg) }

  function injectStyles() {
    if (document.getElementById('bdw-styles')) return
    var s = document.createElement('style')
    s.id = 'bdw-styles'
    s.textContent = [
      '.bdw-fab{position:fixed;right:20px;bottom:20px;z-index:2147483000;display:inline-flex;align-items:center;gap:8px;',
      'min-height:52px;padding:0 22px;border:0;border-radius:999px;color:#fff;cursor:pointer;',
      'font:600 16px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;box-shadow:0 10px 30px -8px rgba(0,0,0,.45);',
      'transition:transform .15s ease,box-shadow .15s ease}',
      '.bdw-fab:hover{transform:translateY(-1px);box-shadow:0 14px 34px -8px rgba(0,0,0,.5)}',
      '.bdw-fab:focus-visible{outline:3px solid #fff;outline-offset:2px;box-shadow:0 0 0 6px rgba(0,0,0,.6)}',
      '.bdw-fab svg{width:20px;height:20px;flex:none}',
      '.bdw-overlay{position:fixed;inset:0;z-index:2147483001;display:none;align-items:center;justify-content:center;',
      'padding:24px;background:rgba(17,12,24,.55)}',
      '.bdw-panel{position:relative;width:100%;max-width:760px;height:min(92vh,900px);background:#fff;',
      'border-radius:20px;overflow:hidden;box-shadow:0 30px 80px -20px rgba(0,0,0,.5)}',
      '.bdw-close{position:absolute;top:10px;right:10px;z-index:1;width:44px;height:44px;border:0;border-radius:999px;',
      'background:rgba(255,255,255,.92);color:#221430;font:400 28px/1 system-ui,sans-serif;cursor:pointer;',
      'box-shadow:0 2px 10px rgba(0,0,0,.15)}',
      '.bdw-close:focus-visible{outline:3px solid #221430;outline-offset:2px}',
      '.bdw-lock,.bdw-lock body{overflow:hidden!important}',
      '@media (max-width:640px){.bdw-overlay{padding:0}.bdw-panel{max-width:none;height:100%;border-radius:0}',
      '.bdw-fab{right:16px;bottom:16px}}',
      '@media (prefers-reduced-motion:reduce){.bdw-fab{transition:none}}',
    ].join('')
    document.head.appendChild(s)
  }
})()
