const form=document.querySelector('#leaveForm');
const from=document.querySelector('#fromDate');
const to=document.querySelector('#toDate');
const feedback=document.querySelector('#feedback');
const submitButton=form.querySelector('button[type="submit"]');
const today=new Date();
const localToday=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
from.min=localToday;to.min=localToday;
from.addEventListener('change',()=>{to.min=from.value||localToday;if(to.value&&to.value<from.value)to.value=from.value});
form.addEventListener('submit',event=>{
  event.preventDefault();
  feedback.textContent='This preview is not connected yet. Google sign-in and secure email delivery must be configured before submitting real leave requests.';
  feedback.scrollIntoView({behavior:'smooth',block:'nearest'});
});
let installPrompt;
const installBtn=document.querySelector('#installBtn');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;installBtn.hidden=false});
installBtn.addEventListener('click',async()=>{if(!installPrompt)return;await installPrompt.prompt();installPrompt=null;installBtn.hidden=true});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
