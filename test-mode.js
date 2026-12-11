import { t } from './i18n.js?v=17';

// Test mode (?test=1, off with ?test=0): adds pretend participants to the calendar, only in this browser tab.
// They are never sent to the server or Firebase, so real calendars are not changed. The flag lives in
// sessionStorage. While it is on, the address keeps ?test=1 and the page offers its own test icon, so a
// home screen shortcut opens in test mode. The share button always shares the link without it.
const TEST_KEY='daybuddy-test-mode';
const requested=new URLSearchParams(location.search).get('test');
try{if(requested==='1')sessionStorage.setItem(TEST_KEY,'1');else if(requested==='0')sessionStorage.removeItem(TEST_KEY)}catch{}
export const testMode=(()=>{try{return sessionStorage.getItem(TEST_KEY)==='1'}catch{return false}})();
{
  const url=new URL(location.href);
  if(testMode)url.searchParams.set('test','1');else url.searchParams.delete('test');
  if(url.href!==location.href)history.replaceState(history.state,'',url.pathname+url.search+url.hash);
}

const FAKE_PREFIX='test-';
const FAKE_NAMES=['Alva','Bosse','Cleo','Dante','Elsa'];
export function isFakeParticipant(id){return String(id).startsWith(FAKE_PREFIX)}

function seededRandom(text){
  let seed=0;for(const char of text)seed=Math.imul(seed^char.charCodeAt(0),2654435761)>>>0;
  return ()=>{seed=(seed+0x6D2B79F5)>>>0;let value=seed;value=Math.imul(value^value>>>15,value|1);value^=value+Math.imul(value^value>>>7,value|61);return ((value^value>>>14)>>>0)/4294967296};
}
function dateKey(date){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}

// The same room gives the same pretend people and days on every reload.
function makeFakes(slug,room){
  const random=seededRandom(slug),pick=(min,max)=>min+Math.floor(random()*(max-min+1));
  const mine=(()=>{try{return localStorage.getItem(`daybuddy:${slug}:participant`)||''}catch{return ''}})();
  // Always 3-5 pretend people, also in small or full fixed groups (addFakes makes room for them).
  const count=pick(3,5);
  const today=new Date();today.setHours(0,0,0,0);
  const day=offset=>dateKey(new Date(today.getFullYear(),today.getMonth(),today.getDate()+offset));
  const offsets=[...Array(56).keys()].map(index=>index+1).sort(()=>random()-.5);
  const everyone=offsets.splice(0,2),nearly=offsets.splice(0,2);
  return FAKE_NAMES.slice(0,count).map((name,index)=>{
    const dates=new Set(everyone.map(day));
    for(const offset of nearly)if(index!==nearly.indexOf(offset)%count)dates.add(day(offset));
    for(let extra=pick(3,7);extra>0;extra--)dates.add(day(offsets[pick(0,offsets.length-1)]));
    const sorted=[...dates].sort();
    return {id:`${FAKE_PREFIX}${index+1}`,name:`${name} (test)`,dates:sorted,preferredDates:random()<.5?[sorted[pick(0,sorted.length-1)]]:[],colorIndex:(room.participants||[]).length+index,createdAt:`9999-01-01T00:00:0${index}.000Z`,fake:true};
  });
}

export function withTestParticipants(api){
  if(!testMode)return api;
  const fakesBySlug=new Map();
  const addFakes=(slug,room)=>{
    if(!room)return room;
    if(!fakesBySlug.has(slug))fakesBySlug.set(slug,makeFakes(slug,room));
    const real=(room.participants||[]).filter(person=>!isFakeParticipant(person.id));
    const fakes=structuredClone(fakesBySlug.get(slug));
    // Fixed groups: grow the group in this tab only, so the pretend people fit and one seat stays free for you.
    const mine=(()=>{try{return localStorage.getItem(`daybuddy:${slug}:participant`)||''}catch{return ''}})();
    const needed=real.length+fakes.length+(real.some(person=>person.id===mine)?0:1);
    const participantCount=room.participantCount==null?room.participantCount:Math.max(room.participantCount,needed);
    return {...room,participantCount,participants:[...real,...fakes]};
  };
  const guard=(id,save)=>{if(isFakeParticipant(id))return Promise.reject(new Error(t('testFakeReadonly')));return save()};
  return {
    ...api,
    async getCalendar(slug){return addFakes(slug,await api.getCalendar(slug))},
    subscribe(slug,onUpdate,onError){return api.subscribe(slug,room=>onUpdate(addFakes(slug,room)),onError)},
    saveParticipant(slug,id,...rest){return guard(id,()=>api.saveParticipant(slug,id,...rest))},
    saveVote(slug,id,...rest){return guard(id,()=>api.saveVote(slug,id,...rest))},
    saveVotes(slug,id,...rest){return guard(id,()=>api.saveVotes(slug,id,...rest))},
    savePreference(slug,id,...rest){return guard(id,()=>api.savePreference(slug,id,...rest))}
  };
}

// A striped bar at the top of every page while test mode is on.
function showBanner(){
  let bar=document.getElementById('testModeBar');
  if(!bar){
    bar=document.createElement('div');bar.id='testModeBar';bar.className='test-mode-bar';bar.setAttribute('role','status');
    document.body.prepend(bar);document.body.classList.add('test-mode');
  }
  const exit=new URL(location.href);exit.searchParams.set('test','0');
  bar.innerHTML=`<strong>TEST</strong><span></span><a></a>`;
  bar.querySelector('span').textContent=t('testBanner');
  const link=bar.querySelector('a');link.textContent=t('testExit');link.href=exit.pathname+exit.search+exit.hash;
}
// Own icon, name and manifest, so "Add to Home Screen" gives a separate, clearly marked test shortcut.
function useTestIcons(){
  const set=(selector,attribute,value)=>document.querySelectorAll(selector).forEach(element=>element.setAttribute(attribute,value));
  set('link[rel="apple-touch-icon"]','href','/apple-touch-icon-test.png');
  set('link[rel="icon"]','href','/app-icon-test.svg');
  set('link[rel="manifest"]','href','/site-test.webmanifest');
  set('meta[name="apple-mobile-web-app-title"]','content','DG Test');
  set('meta[name="theme-color"]','content','#ffc400');
}
if(testMode){
  useTestIcons();
  if(document.body)showBanner();else document.addEventListener('DOMContentLoaded',showBanner,{once:true});
  document.addEventListener('daybuddy-language-change',showBanner);
}
