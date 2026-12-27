// Happy Snoot measures actions, never messages, form answers, full URLs or link targets.
(() => {
  'use strict'
  if (location.hostname !== 'happysnootpetcare.com' || location.protocol !== 'https:') return
  const privacy = document.getElementById('privacy')
  const button = document.getElementById('privacyOpen')
  const toggle = document.getElementById('statsToggle')
  const status = document.getElementById('statsStatus')
  const respectSignal = navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1'
  let blocked = false, remember = true
  try { blocked = localStorage.getItem('snoot_metrics_off') === 'yes' } catch { remember = false; blocked = true }
  if (privacy && button && typeof privacy.showModal === 'function') {
    button.hidden = false
    const update = () => {
      toggle.hidden = !!respectSignal || !remember
      toggle.textContent = blocked ? 'Turn on analytics' : 'Turn off analytics'
      status.textContent = respectSignal ? 'Analytics are off because of your browser’s privacy settings.' :
        !remember ? 'Analytics are off because this browser blocks storage.' :
        blocked ? 'Analytics are off in this browser.' : 'Analytics are on in this browser.'
    }
    button.onclick = () => { update(); privacy.showModal() }
    toggle.onclick = () => {
      try {
        if (blocked) localStorage.removeItem('snoot_metrics_off')
        else localStorage.setItem('snoot_metrics_off','yes')
      } catch { status.textContent = 'Your browser could not save this preference.'; return }
      blocked = !blocked
      update()
      if (blocked) {
        document.getElementById('statsRelay')?.remove()
        for (const item of document.cookie.split(';')) {
          const key = item.trim().split('=')[0]
          if (/^snoot[_a-zA-Z0-9]+$/.test(key)) {
            document.cookie = key+'=;Max-Age=0;path=/;Secure'
            document.cookie = key+'=;Max-Age=0;path=/;Domain=happysnootpetcare.com;Secure'
          }
        }
      } else status.textContent = 'Analytics will start on your next visit.'
    }
  }
  if (blocked || respectSignal) return

  const byId = id => document.getElementById(id)
  const form = byId('inquiry'), dialog = document.querySelector('dialog')
  const seen = new Set()
  const origin = location.origin
  const sections = ['services','hikes','meet','reviews','faq','contact']
  const careTypes = ['walking','dog_sitting','cat_sitting','hiking','meet_greet','question']
  const service = () => careTypes[form.elements.care.selectedIndex] || 'other'
  const sectionOf = el => sections.find(s => el.closest('#'+s)) || 'hero'
  const initialQR = dialog.open && byId('edit').hidden && !byId('preview').hidden
  const friend = /(?:^|[?&])ref=friend(?:&|$)/.test(location.search || '')
  let source = initialQR ? 'qr' : 'direct'
  let qr = initialQR
  function once(name) {
    if (seen.has(name)) return
    seen.add(name)
    report(name)
  }
  function handoff(action) {
    once(qr ? 'qr_'+action : action)
    if (!qr) {
      once('contact_intent')
      if (friend) once('referral_intent')
      if (ai) once('ai_intent')
      once('intent_from_'+source)
      if (action !== 'call_click') {
        once('text_intent')
        once('text_for_'+service())
      }
    } else {
      once('qr_contact_intent')
      if (friend) once('referral_qr_intent')
    }
  }
  function start() {
    once(initialQR ? 'qr_received' : 'site_visit')
    if (ai && !initialQR) once('ai_visit')
    if (friend) once(initialQR ? 'referral_qr_received' : 'referral_visit')
    window.addEventListener('snoot-share-handoff', () => once('recommend_handoff'))
    window.addEventListener('snoot-share-copy', () => once('recommend_copy'))
    if ('IntersectionObserver' in window) {
      const timers = new Map()
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const el = entry.target
          clearTimeout(timers.get(el))
          if (entry.intersectionRatio >= .6) timers.set(el,setTimeout(() => {
            if (!document.hidden && !dialog.open) {
              once('view_'+sectionOf(el))
              observer.unobserve(el)
            }
          },800))
        }
      }, {threshold:.6})
      for (const id of sections) {
        const title = byId(id).querySelector('h2,h3')
        if (title) observer.observe(title)
      }
    }
    document.addEventListener('click', e => {
      const el = e.target.closest('a,button,summary')
      if (!el) return
      if (el === byId('recommend')) once('recommend_tap')
      else if (el.matches('a.ask') && dialog.open) {
        qr = false
        source = el.closest('#services') ? service() : sectionOf(el)
        once('inquiry_open')
        if (friend) once('referral_open')
        once('open_from_'+source)
      } else if (el.matches('a[href^="tel:"]')) {
        if (!dialog.open) {
          qr = false
          source = el.closest('header') ? 'header' : 'contact'
        }
        handoff('call_click')
      } else if (el === byId('sms')) handoff('message_click')
      else if (el === byId('edit')) once('edit_details')
      else if (el === byId('zoom')) once('qr_enlarge')
      else if (el.matches('a[href^="https://maps.app.goo.gl/"]')) {
        once('google_reviews_click')
        if (friend) once('referral_reviews')
      }
      else if (el.matches('nav a,.hero a[href="#services"]')) {
        const id = sections.find(s => el.hash === '#'+s)
        if (id) once('nav_'+id)
      } else if (el.matches('summary') && !el.parentElement.open) once('faq_open')
      else if (el.closest('[data-gallery]')) once('gallery_'+sectionOf(el))
    })
    form.addEventListener("input", () => once("inquiry_start"))
    form.addEventListener('submit', () => {
      if (!byId('preview').hidden) {
        once('inquiry_preview')
        if (friend) once('referral_preview')
        once('preview_for_'+service())
      }
    })
    // Only count successful clipboard writes, never a manual-copy fallback.
    const status = byId('preview').querySelector('[role=status]')
    new MutationObserver(() => {
      if (status.textContent.startsWith('Copied.')) handoff('copy_success')
    }).observe(status,{childList:true})
    window.addEventListener('hashchange', () => {
      if (dialog.open && byId('edit').hidden && !byId('preview').hidden) {
        qr = true
        source = 'qr'
        once('qr_received')
      }
    })
  }
  // Send only enumerated events to the measurement page. Keep Google's tag away from forms and SMS links.
  const relay = document.createElement('iframe')
  relay.hidden = true
  relay.id = 'statsRelay'
  relay.title = 'Site usage statistics'
  relay.referrerPolicy = 'no-referrer'
  relay.setAttribute('aria-hidden','true')
  const pending = []
  let ready = false
  const report = name => {
    if (blocked || !relay.isConnected) return
    if (!ready) pending.push(name)
    else relay.contentWindow.postMessage(name, origin)
  }
  // Recognizable AI click-throughs only. Never forward a query, prompt or raw referrer.
  const assistants = ['chatgpt.com','chat.openai.com','perplexity.ai','claude.ai','gemini.google.com','copilot.microsoft.com']
  const sources = [...assistants,'google.com','bing.com','duckduckgo.com','facebook.com','instagram.com','nextdoor.com','yelp.com']
  let ref = ''
  try {
    const host = new URL(document.referrer).hostname
    ref = sources.find(s => host === s || host.endsWith('.'+s)) || ''
  } catch {}
  if (!ref && new URLSearchParams(location.search).get('utm_source') === 'chatgpt.com') ref = 'chatgpt.com'
  const ai = !friend && assistants.includes(ref)
  relay.src = '/measure.html?v=friend1' + (ref ? '&from='+ref : '')
  relay.onload = () => {
    ready = true
    for (const n of pending.splice(0)) report(n)
  }
  document.body.append(relay)
  start()

})()
