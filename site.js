const get = id => document.getElementById(id)
const toggle = document.querySelector('.toggle')
toggle.hidden = false
const setMenu = open => toggle.setAttribute('aria-expanded', String(open))
toggle.onclick = () => setMenu(toggle.getAttribute('aria-expanded') !== 'true')
get('links').onclick = () => setMenu(false)
document.addEventListener('keydown',e=>{
  if(e.key === 'Escape' && toggle.getAttribute('aria-expanded')==='true'){
    setMenu(false)
    toggle.focus()
  }
})
const dialog=document.querySelector('dialog'), form=get('inquiry'), preview=get('preview')
const draft=get('draft'), statusText=preview.querySelector('[role=status]')
// Only share these public links. The current address could contain a private QR draft.
const friendLink = 'https://happysnootpetcare.com/?ref=friend'
const referredVisit = /(?:^|[?&])ref=friend(?:&|$)/.test(location.search || '')
const recommend = get('recommend'), shareStatus = get('shareStatus'), shareNote = get('shareNote')
const recommendation = 'I recommend Brenna at Happy Snoot Pet Care in Renton.\n\nGoogle reviews\nhttps://maps.app.goo.gl/asY6msK4QoMZ1noT6\n\nServices and availability'
recommend.hidden = false
recommend.onclick = async () => {
  shareStatus.textContent = ''
  shareNote.hidden = true
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({title:'Happy Snoot Pet Care',text:recommendation,url:friendLink})
      window.dispatchEvent(new Event('snoot-share-handoff'))
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  const message = recommendation+'\n'+friendLink
  try {
    await navigator.clipboard.writeText(message)
    shareStatus.textContent = 'Copied! Paste the review and website links into a message.'
    window.dispatchEvent(new Event('snoot-share-copy'))
  } catch {
    shareStatus.textContent = 'Copy this note and paste it into a message.'
    shareNote.value = message
    shareNote.hidden = false
    shareNote.focus()
    shareNote.select()
  }
}

function editDetails(){
  fromPhoneLink=false
  guide.textContent=intro
  get('edit').hidden=false
  clearQR()
  form.hidden=false
  preview.hidden=true
  statusText.textContent=''
  form.elements.care.focus()
}
if(typeof dialog.showModal==='function'){
  document.querySelectorAll('.ask').forEach(link=>{
    link.onclick=e=>{
      e.preventDefault()
      if(link.dataset.care) form.elements.care.value=link.dataset.care
      dialog.showModal()
      editDetails()
      dialog.scrollTop=0
    }
  })
}
document.querySelector('.close').onclick=()=>dialog.close()
get('edit').onclick=editDetails
function updateSMS(){
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(/Mac/.test(navigator.platform)&&navigator.maxTouchPoints>1)
  get('sms').href='sms:+12066731526'+(ios?'&':'?')+'body='+encodeURIComponent(draft.value)
  statusText.textContent=''
  syncQR()
}
draft.oninput=updateSMS
// Keep the client's words and paragraph breaks. Only split long blocks at sentence boundaries.
function formatNotes(text){
  if(text.length<=180 || typeof Intl==='undefined' || typeof Intl.Segmenter!=='function') return text
  const sentences=new Intl.Segmenter('en',{granularity:'sentence'})
  return text.split('\n').map(line=>{
    if(line.length<=180) return line
    const paragraphs=[]
    let current=''
    for(const {segment} of sentences.segment(line)){
      if(current && current.length+segment.length>180){
        paragraphs.push(current.trimEnd())
        current=''
      }
      current+=segment
    }
    return [...paragraphs,current].join('\n\n')
  }).join('\n')
}
const requests={
  'Dog walking':'Could you share your availability and rates for dog walking?',
  'Dog sitting':'Could you share your availability and rates for dog sitting?',
  'Cat sitting':'Could you share your availability and rates for cat sitting?',
  'Free meet-and-greet':'Could we arrange a free meet-and-greet?',
  'Multiple services or a question':'Could we talk about care options and rates?'
}
form.onsubmit=e=>{
  e.preventDefault()
  const {care,pets,area,dates,notes}=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
  const hike=care==='One-off hike'
  const source=referredVisit ? 'A friend recommended Happy Snoot.' : 'I found Happy Snoot online.'
  const question=requests[care] || 'Could you confirm availability and rates?'
  const opening=hike ? 'Hi Brenna! Could we schedule a one-off hike?' : 'Hi Brenna! '+source+'\n'+question
  draft.value=[
    opening,
    'Area: '+area+'\nDates: '+dates,
    (hike?'Dog: ':'Pets: ')+pets,
    notes && 'Notes: '+formatNotes(notes),
    hike && 'What distance would you recommend, and how much would it cost?'
  ].filter(Boolean).join('\n\n')
  form.hidden=true
  preview.hidden=false
  updateSMS()
  dialog.scrollTop=0
  draft.scrollTop=0
  get('draftTitle').focus({preventScroll:true})
}
get('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(draft.value)
    statusText.textContent='Copied. Paste into a text to (206) 673-1526.'
  }catch{
    draft.focus()
    draft.select()
    statusText.textContent='Copy the selected text and send it to (206) 673-1526.'
  }
}

const transfer=get('transfer'), code=get('code'), pixels=get('pixels'), hint=get('scanHint')
const scanHelp=hint.textContent, wide=window.matchMedia('(min-width:800px)')
const guide=get('guide'), intro=guide.textContent
const zoom=get('zoom')
let pending, fromPhoneLink=false
function expandCode(expanded){
  zoom.setAttribute('aria-expanded',String(expanded))
  zoom.textContent=expanded?'Back to message':'Enlarge code'
}
zoom.onclick=()=>{
  expandCode(zoom.getAttribute('aria-expanded')!=='true')
  dialog.scrollTop=0
}

function clearQR(){
  clearTimeout(pending)
  expandCode(false)
  zoom.hidden=true
  pixels.setAttribute('d','')
  code.setAttribute('hidden','')
}
function drawQR(){
  const bytes=new TextEncoder().encode(draft.value)
  if(!draft.value.trim() || bytes.length>2000){
    hint.textContent=bytes.length>2000?'Shorten your message to make it scannable, or use Copy text.':'Enter a message to see your code.'
    return
  }
  // A fragment stays out of HTTP requests. The destination number is fixed on the receiving page.
  const token=btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
  try{
    const matrix=window.makeSnootQR((referredVisit ? friendLink : 'https://happysnootpetcare.com/')+'#draft='+token)
    // Four clear modules around the symbol help phone cameras locate its edges.
    const size=matrix.length+8
    let path=''
    matrix.forEach((row,y)=>{
      for(let x=0;x<row.length;x++){
        if(!row[x]) continue
        const start=x
        while(row[x+1]) x++
        path+='M'+(start+4)+' '+(y+4)+'h'+(x-start+1)+'v1H'+(start+4)+'Z'
      }
    })
    code.setAttribute('viewBox','0 0 '+size+' '+size)
    pixels.setAttribute('d',path)
    code.style.setProperty('--normal',Math.max(2,Math.floor(294/size))*size+'px')
    code.style.setProperty('--large',Math.max(3,Math.floor(530/size))*size+'px')
    code.removeAttribute('hidden')
    zoom.hidden=false
    hint.textContent=scanHelp
  }catch{
    hint.textContent='Couldn’t create a code. Use Copy text or open Messages here.'
  }
}
function syncQR(){
  clearQR()
  transfer.hidden=preview.hidden || !wide.matches || fromPhoneLink || !window.makeSnootQR
  if(transfer.hidden) return
  hint.textContent='Updating code…'
  pending=setTimeout(drawQR,160)
}
wide.addEventListener('change',syncQR)
dialog.addEventListener('close',clearQR)

function openPhoneDraft(){
  if(!location.hash.startsWith('#draft=') || typeof dialog.showModal!=='function') return
  const token=location.hash.slice(7)
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  if(!/^[A-Za-z0-9_-]{1,2667}$/.test(token)) return
  try{
    const data=atob(token.replace(/-/g,'+').replace(/_/g,'/'))
    const message=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(data,c=>c.charCodeAt(0)))
    if(!message.trim()) return
    fromPhoneLink=true
    draft.value=message
    form.hidden=true
    preview.hidden=false
    get('edit').hidden=true
    guide.textContent='Review your text for Brenna. Tap Open Messages, then send it when you’re ready.'
    updateSMS()
    if(!dialog.open) dialog.showModal()
    get('sms').focus({preventScroll:true})
    dialog.scrollTop=0
  }catch{
    // Malformed links leave the ordinary inquiry form available.
  }
}
window.addEventListener('hashchange',openPhoneDraft)
openPhoneDraft()

// The first photo remains visible without JavaScript.
function setupPhotoGallery(gallery){
  const images=[...gallery.querySelectorAll('img')]
  const controls=gallery.querySelector('.photo-controls')
  const [toggle,previous,next]=controls.querySelectorAll('button')
  const counter=controls.querySelector('.photo-nav span')
  const caption=controls.querySelector('.photo-caption')
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  let index=0, paused=reduced.matches, visible=false, timer

  function schedule(){
    clearTimeout(timer)
    if(!paused && visible && !document.hidden && !dialog.open){
      timer=setTimeout(()=>{if(!dialog.open) show(1,false)},5500)
    }
  }
  function setPaused(value){
    paused=value
    toggle.classList.toggle('paused',paused)
    toggle.setAttribute('aria-label',paused?'Play slideshow':'Pause slideshow')
    schedule()
  }
  function show(step,manual=true){
    if(manual) setPaused(true)
    let target=index
    for(let i=0;i<images.length;i++){
      target=(target+step+images.length)%images.length
      if(images[target].naturalWidth) break
    }
    if(target!==index && images[target].naturalWidth){
      images[index].setAttribute('aria-hidden','true')
      index=target
      images[index].removeAttribute('aria-hidden')
      counter.textContent=(index+1)+' / '+images.length
      if(manual) caption.textContent='Photo '+(index+1)+' of '+images.length+'. '+images[index].alt
    }
    schedule()
  }
  toggle.onclick=()=>setPaused(!paused)
  previous.onclick=()=>show(-1)
  next.onclick=()=>show(1)
  gallery.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft' || event.key==='ArrowRight'){
      event.preventDefault()
      show(event.key==='ArrowLeft'?-1:1)
    }
  })
  gallery.addEventListener('focusin',event=>{
    if(event.target!==toggle && event.target.matches(':focus-visible')) setPaused(true)
  })
  let start
  gallery.addEventListener('touchstart',event=>{
    start=event.touches.length===1 && !event.target.closest('button') ? event.touches[0] : null
  },{passive:true})
  gallery.addEventListener('touchend',event=>{
    if(!start) return
    const touch=event.changedTouches[0],dx=touch.clientX-start.clientX,dy=touch.clientY-start.clientY
    start=null
    if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5) show(dx<0?1:-1)
  },{passive:true})
  reduced.addEventListener('change',()=>{if(reduced.matches) setPaused(true)})
  document.addEventListener('visibilitychange',schedule)
  dialog.addEventListener('close',schedule)
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{
      visible=entry.intersectionRatio>=.25
      schedule()
    },{threshold:.25}).observe(gallery)
  }else visible=true
  controls.hidden=false
  setPaused(paused)
}
document.querySelectorAll('[data-gallery]').forEach(setupPhotoGallery)
