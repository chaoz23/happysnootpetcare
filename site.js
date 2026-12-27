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
form.onsubmit=e=>{
  e.preventDefault()
  const {care,pets,area,dates,notes}=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
  const question=care==='Free meet-and-greet'?'Could we arrange a free meet-and-greet?':'Could you confirm availability and rates?'
  const hike=care==='One-off hike'
  const lines=hike
    ? ['Hi Brenna! Could we schedule a one-off hike?', 'Dog: '+pets, 'Area: '+area, 'Preferred dates: '+dates, notes, 'What distance would you recommend, and how much would it cost?']
    : ['Hi Brenna! I found Happy Snoot online.', 'Care: '+care,'Pets: '+pets,'Area: '+area,'Schedule: '+dates,notes,question]
  draft.value=lines.filter(Boolean).join('\n')
  form.hidden=true
  preview.hidden=false
  updateSMS()
  dialog.scrollTop=0
  draft.focus()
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
    const matrix=window.makeSnootQR('https://happysnootpetcare.com/#draft='+token)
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
