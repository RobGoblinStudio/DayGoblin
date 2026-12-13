/* Haptik på alla knappar och länkar (samma teknik som DartGoblin).
   Android: navigator.vibrate.
   iPhone: Safari saknar vibrate. Men när användaren själv trycker på en "switch"-kryssruta
   (<input type=checkbox switch>, iOS 18+) ger iOS en haptisk knäpp. Därför läggs en osynlig etikett med
   en sådan ruta över varje tryckyta. Trycket går igenom den och vidare till knappens vanliga klick.
   Att klicka på rutan från kod fungerar inte längre (iOS 26.5), så det måste vara användarens eget tryck. */
const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const TARGETS='button,a[href],[role="tab"]';

export function buzz(ms=10){if(isIOS)return;try{navigator.vibrate?.(ms)}catch{}}

function addLayer(el){
  if(el.querySelector(':scope>.haptic'))return;
  const label=document.createElement('label');label.className='haptic';label.setAttribute('aria-hidden','true');
  const input=document.createElement('input');input.type='checkbox';input.setAttribute('switch','');input.tabIndex=-1;input.className='haptic__input';
  input.addEventListener('click',event=>event.stopPropagation());
  label.append(input);el.classList.add('has-haptic');el.append(label);
}
function scan(root){
  if(root.nodeType!==1)return;
  if(root.matches(TARGETS))addLayer(root);
  root.querySelectorAll(TARGETS).forEach(addLayer);
}

if(isIOS){
  const start=()=>{
    scan(document.body);
    new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(!node.classList?.contains('haptic'))scan(node)}).observe(document.body,{childList:true,subtree:true});
  };
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
  // Etiketten "tar" klicket, så knappens egen standardhandling (skicka formulär, följa länk) måste göras här.
  document.addEventListener('click',event=>{
    const label=event.target.closest?.('.haptic');if(!label||event.defaultPrevented)return;
    const host=label.parentElement;
    if(host.matches('button')&&!host.disabled&&host.type==='submit'&&host.form)host.form.requestSubmit(host);
    else if(host.matches('a[href]')){if(host.target==='_blank')window.open(host.href,'_blank','noopener');else location.assign(host.href)}
  });
}else{
  // Android m.fl.: en kort tick på varje tryck.
  document.addEventListener('click',event=>{const host=event.target.closest?.(TARGETS);if(host&&!host.disabled)buzz(10)},true);
}
