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
}
draft.oninput=updateSMS
form.onsubmit=e=>{
  e.preventDefault()
  const {care,pets,area,dates,notes}=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v.trim()]))
  const question=care==='Free meet-and-greet'?'Could we arrange a free meet-and-greet?':'Could you confirm availability and rates?'
  draft.value=['Hi Brenna! I found Happy Snoot online.', 'Care: '+care,'Pets: '+pets,'Area: '+area,'Schedule: '+dates,notes,question].filter(Boolean).join('\n')
  updateSMS()
  form.hidden=true
  preview.hidden=false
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
