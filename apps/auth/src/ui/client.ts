/**
 * The sign-in pages' one inline script, served verbatim: a `String.raw` with no
 * interpolation, so a regex like `\D` reaches the browser as written (a plain
 * template literal would turn it into `D`). Its hash is in the CSP (assets.ts);
 * `client.test.ts` runs it in jsdom against the rendered pages.
 * Everything it adds is an enhancement: without it every action is a plain form
 * post or link. It adds the `js` class (the code field painted as six slots),
 * the inline email check, busy buttons, the digit filter, auto-submit, in-page
 * wrong-code handling, the resend cooldown and Not now's `history.back()`,
 * and passkeys where the browser has WebAuthn's JSON methods (the `pk`
 * class shows the button; the email field's autofill offers them too):
 * options from `/passkey/options`, the browser's sheet, the answer to
 * `/passkey/verify`; a passkey on no account is reported to the browser
 * (`signalUnknownCredential`) so it stops offering it. No library: the
 * pages ship this one hashed script, and the browser's own
 * `parseRequestOptionsFromJSON` and `toJSON()` do what SimpleWebAuthn's
 * browser half would.
 * After a wrong code the slots keep the digits (red, drawn selected) but the
 * field starts empty: wherever a click puts the caret, typing or pasting is a
 * new code, and nothing is sent until six new digits are in. Without the script
 * the server's page keeps the digits in the field to correct. A verify answer
 * replaces the body in place, with its style when it's another page (the start
 * page after too many tries). It runs in <head>, so the `js` class is set
 * before the first paint. Forms carry an input named `action` (OpenAuth's
 * field), so `form.action` is that input: read the attribute instead.
 */
export const CLIENT_SCRIPT = String.raw`(function(){
var d=document,N=6,COOL=30,RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/,sent=0,timer=0,PKC=window.PublicKeyCredential,PK=!!(PKC&&PKC.parseRequestOptionsFromJSON&&navigator.credentials),ac=0;
d.documentElement.classList.add('js');if(PK)d.documentElement.classList.add('pk');
function q(s){return d.querySelector(s)}
function say(t){var l=q('#live');if(l)l.textContent=t}
function busy(b,v){if(!b)return;if(v){b.setAttribute('data-v',v);b.setAttribute('aria-busy',String(v==='busy'))}else{b.removeAttribute('data-v');b.removeAttribute('aria-busy')}}
function nn(){var a=q('.a-nn');if(!a)return;a.addEventListener('click',function(e){try{if(history.length>1&&d.referrer&&new URL(d.referrer).origin===new URL(a.href).origin){e.preventDefault();history.back()}}catch(x){}})}
function providers(){d.querySelectorAll('a[data-busy]').forEach(function(a){a.addEventListener('click',function(e){if(a.getAttribute('data-v')){e.preventDefault();return}busy(a,'busy');say(a.getAttribute('data-busy'))})})}
function email(f){var i=q('#em'),box=i.parentNode,m=q('#em-m'),t=m.querySelector('span'),b=f.querySelector('.a-btn');
function bad(on){box.classList.toggle('bad',on);i.setAttribute('aria-invalid',String(on));m.hidden=!on;t.textContent=on?t.getAttribute('data-t'):''}
if(i.autofocus&&i.value){i.focus();i.select()}i.addEventListener('input',function(){if(!m.hidden)bad(false)});
f.addEventListener('submit',function(e){if(b.getAttribute('data-v')){e.preventDefault();return}var v=i.value.trim();if(!RE.test(v)){e.preventDefault();bad(true);i.focus();return}i.value=v;i.readOnly=true;busy(b,'busy');say('Sending code')})}
function code(f){var pg=q('.a-pg'),i=q('#code'),o=i.parentNode,sl=o.querySelectorAll('.a-sl'),b=f.querySelector('.a-btn'),old='',last;
function st(s){if(s)pg.setAttribute('data-state',s);return pg.getAttribute('data-state')}
if(st()==='wrong'){old=i.value;i.value=''}last=i.value;
function fresh(){st('typing');o.classList.remove('bad','shake');old=''}
function paint(pop){var s=st(),w=s==='wrong',v=w?old:i.value,fo=d.activeElement===i,on=fo&&!w&&s!=='checking'&&s!=='ok'?Math.min(v.length,N-1):-1;
o.classList.toggle('sel',w&&fo&&v.length>0);
for(var k=0;k<N;k++){var c=sl[k],ch=v.charAt(k),x=c.firstChild;if(x.textContent!==ch)x.textContent=ch;if(k===pop&&ch){x.classList.remove('pop');void x.offsetWidth;x.classList.add('pop')}c.classList.toggle('f',!!ch);c.classList.toggle('on',k===on);c.classList.toggle('cr',k===on&&!ch)}}
function submit(){var s=st();if(s==='checking'||s==='ok')return;if(i.value.length<N){i.focus();return}st('checking');busy(b,'busy');paint(-1);say('Signing in');
fetch(f.getAttribute('action'),{method:'POST',body:new FormData(f),credentials:'same-origin',redirect:'manual',headers:{'x-tvs-js':'1'}}).then(function(r){
if(r.type==='opaqueredirect'){f.submit();return}
if((r.headers.get('content-type')||'').indexOf('json')>-1)return r.json().then(function(j){st('ok');busy(b,'ok');say('Signed in. Taking you back.');location.replace(j.next)});
return r.text().then(swap)}).catch(function(){f.submit()})}
i.addEventListener('input',function(){var s=st();if(s==='checking'||s==='ok'){i.value=last;return}
var v=i.value.replace(/\D/g,'').slice(0,N),grew=v.length>last.length;if(i.value!==v)i.value=v;if(s==='wrong')fresh();last=v;paint(grew?v.length-1:-1);if(v.length===N)submit()});
i.addEventListener('keydown',function(e){if(st()==='wrong'&&(e.key==='Backspace'||e.key==='Delete')){fresh();paint(-1)}});
['focus','blur','select','keyup','click'].forEach(function(t){i.addEventListener(t,function(){paint(-1)})});
f.addEventListener('submit',function(e){e.preventDefault();submit()});
if(!i.disabled)i.focus();paint(-1)}
function swap(h){var n=new DOMParser().parseFromString(h,'text/html'),os=d.querySelector('style'),ns=n.querySelector('style');d.title=n.title;if(os&&ns&&os.textContent!==ns.textContent)os.textContent=ns.textContent;d.body.replaceWith(d.adoptNode(n.body));init()}
function pkSay(k){var m=q('#pk-m');if(!m)return;m.hidden=!k;m.lastChild.textContent=k?m.getAttribute('data-'+k):''}
function pkOpts(){return fetch('/passkey/options',{method:'POST',body:'{}',credentials:'same-origin',headers:{'content-type':'application/json'}}).then(function(r){if(!r.ok)throw new Error('options');return r.json()})}
function pkGet(o,auto){if(ac)ac.abort();ac=new AbortController();var p={publicKey:PKC.parseRequestOptionsFromJSON(o),signal:ac.signal};if(auto)p.mediation='conditional';return navigator.credentials.get(p)}
function pkSend(c,o){var b=q('#pk');busy(b,'busy');say('Signing in');
return fetch('/passkey/verify',{method:'POST',body:JSON.stringify(c.toJSON()),credentials:'same-origin',headers:{'content-type':'application/json','x-tvs-js':'1'}}).then(function(r){
if((r.headers.get('content-type')||'').indexOf('json')<0)return r.text().then(swap);
return r.json().then(function(j){if(r.ok&&j.next){busy(b,'ok');say('Signed in. Taking you back.');location.replace(j.next);return}
busy(b);if(j.unknown_passkey&&PKC.signalUnknownCredential)PKC.signalUnknownCredential({rpId:o.rpId,credentialId:c.id}).catch(function(){});pkSay(j.unknown_passkey?'unknown':'failed');auto()})})}
function pkRun(auto){return pkOpts().then(function(o){return pkGet(o,auto).then(function(c){if(c)return pkSend(c,o)})})}
function auto(){if(!PK||!q('#pk')||!q('#em')||!PKC.isConditionalMediationAvailable)return;PKC.isConditionalMediationAvailable().then(function(ok){if(ok)return pkRun(true)}).catch(function(){})}
function passkey(){var b=q('#pk');if(!b||!PK)return;b.addEventListener('click',function(){if(b.getAttribute('data-v'))return;pkSay();busy(b,'busy');say(b.getAttribute('data-busy'));
pkRun(false).catch(function(e){busy(b);var n=e&&e.name;if(n==='AbortError')return;if(n!=='NotAllowedError')pkSay('failed');auto()})});auto()}
function cool(){var r=q('#res');if(!r)return;if(r.hasAttribute('data-fresh'))sent=Date.now();var b=q('#rsb');
b.addEventListener('click',function(e){if(b.getAttribute('aria-disabled')==='true')e.preventDefault()});clearTimeout(timer);tick()}
function tick(){var b=q('#rsb'),w=q('#res-in');if(!b||!w)return;var left=COOL-Math.floor((Date.now()-sent)/1000);
if(sent&&left>0){b.setAttribute('aria-disabled','true');w.hidden=false;w.lastChild.textContent='0:'+(left<10?'0':'')+left;timer=setTimeout(tick,1000-(Date.now()-sent)%1000)}else{b.removeAttribute('aria-disabled');w.hidden=true}}
function init(){nn();providers();var e=q('#ef');if(e)email(e);var c=q('#cf');if(c)code(c);passkey();cool()}
addEventListener('pageshow',function(e){if(!e.persisted)return;d.querySelectorAll('[data-v]').forEach(function(b){busy(b)});var i=q('#em');if(i)i.readOnly=false});
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',init);else init();
})();`;
