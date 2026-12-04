// The popup: the services and their state, and each one's consent screen.
// No sign-in leaves the browser until Continue (before that a full code is
// only checked), but for a Sync now the worker runs without it: the popup
// then shows it syncing.

import {
  disclosure,
  isCode,
  liveOutcomes,
  livePending,
  OUTCOMES_KEY,
  PENDING_KEY,
  PENDING_TTL_MS,
  recordOutcome,
  syncing,
} from './consent.js';
import {
  CONNECTIONS_KEY,
  failedKey,
  linkedOf,
  PRODUCTION_ORIGIN,
  readLinks,
  SITE_ORIGIN,
  updateResults,
} from './origins.js';
import { SERVICE_IDS, SERVICES } from './services.js';

// chrome.storage.local: the service left open, so the popup reopens on it
const SERVICE_KEY = 'service';

const form = document.querySelector('#link');
const input = document.querySelector('#code');
const otp = document.querySelector('#otp');
const slots = [...otp.querySelectorAll('.sl')];
const submit = document.querySelector('#submit');
const cancel = document.querySelector('#cancel');
const status = document.querySelector('#status');
const homeStatus = document.querySelector('#home-status');
const signedOut = document.querySelector('#signed-out');
const bar = document.querySelector('#closing');
const retry = document.querySelector('#retry');
const home = document.querySelector('#home');
const list = document.querySelector('#services');
const view = document.querySelector('#service');
const back = document.querySelector('#back');
const title = document.querySelector('#service-title');
const pair = document.querySelector('#pair');
const sentence = document.querySelector('#disclosure');
const destination = document.querySelector('#destination');
const done = document.querySelector('#done');
const again = document.querySelector('#again');
const doneBody = document.querySelector('#done-body');
const account = document.querySelector('#account');
const logos = [...document.querySelectorAll('[data-logo]')];

const DIGITS = 4;

// Keyed on the reasons the site forwards; anything else gets the generic line
const message = (reason, { name, site: signIn }) =>
  ({
    'bad-code':
      'That code isn’t valid, or it expired. Get a new one on tvseri.es.',
    // Signed in to a service read from its site, still on its profile picker
    'no-profile': `Pick a profile on ${name}, then try again.`,
    // A Sync now never switches profiles
    'profile-changed': `${name} is on another profile than the one you connected. Switch back to it on ${signIn}, then try again.`,
    'rate-limited': 'Too many tries. Try again later.',
    'signed-out': `This browser isn’t signed in to ${name}. Sign in on ${signIn}, then try again.`,
    // The service's tab didn't load or left its site: not tvseri.es's fault
    'site-not-loaded': `${name} didn’t load. Open ${signIn} in this browser, then try again.`,
    'test-read-failed': `${name} didn’t answer the check. Try again in a moment.`,
    unavailable: 'tvseri.es couldn’t be reached. Try again shortly.',
  })[reason];
const GENERIC_MESSAGE = 'Couldn’t connect. Try again.';
const EXPIRED_MESSAGE = 'That code expired. Get a new one on tvseri.es.';
const CANCELLED_MESSAGE = 'Cancelled on tvseri.es.';
const SIGNED_OUT_MESSAGE =
  'Sign in to tvseri.es to see every computer’s connections.';

// The live regions stay in the DOM and only their text changes, so screen
// readers announce it
const sayIn = (region, base) => (text, tone) => {
  region.textContent = text;
  region.className = tone ? `${base} ${tone}` : base;
};
const say = sayIn(status, 'note');
const sayHome = sayIn(homeStatus, 'note top');

// A note on the list that only explains a moment goes after two seconds
const FLEETING_MS = 2000;
let fleeting = null;

// A screen (the list or a service) swaps in: it rises 6px and fades in
// (popup.css), as the site's cards swap, even when it swaps over itself
const showScreen = (screen) => {
  home.hidden = true;
  view.hidden = true;
  // Laid out hidden first, so the screen starts its rise again
  screen.getBoundingClientRect();
  screen.hidden = false;
};

// The service open in the popup, null on the list
let service = null;
const config = () => SERVICES[service];

let pending = null;

// The worker hears over this port which site request the popup shows, so
// the site can say whether the popup is open on it; the port closing is the
// popup closing
let port = null;
let shown = null;
const RECONNECT_MS = 250;
const connect = () => {
  port = chrome.runtime.connect({ name: 'popup' });
  port.postMessage({ showing: shown });
  // The worker stops when idle, closing the port: a new one starts it
  // again. Posting to the closed one would throw meanwhile
  port.onDisconnect.addListener(() => {
    port = null;
    setTimeout(connect, RECONNECT_MS);
  });
};
const show = (code) => {
  shown = code;
  port?.postMessage({ showing: code });
};

let busy = false;

// After a site request links, the popup closes itself once "linked" has been
// seen, and reopens on the list; a note and a bar filling for the three
// seconds say so, with only the result on screen. A touch or a key keeps it
// open: both go, and the screen's ways on (All services, Use another code)
// come back. Three seconds is enough: the work is done and the site's card
// shows the same result, so closing loses nothing. A Continue made with the
// keyboard never closes it, as a keyboard or screen reader user can't be
// told to be quick
const CLOSE_AFTER_LINK_MS = 3000;
let keyboardLast = false;
bar.style.setProperty('--closing', `${CLOSE_AFTER_LINK_MS}ms`);
let closing = null;
const closeSoon = () => {
  if (keyboardLast) {
    return;
  }
  back.hidden = true;
  again.hidden = true;
  say('Closing in a moment', 'ok tick');
  bar.hidden = false;
  closing = setTimeout(() => window.close(), CLOSE_AFTER_LINK_MS);
};
const keepOpen = () => {
  if (closing === null) {
    return;
  }
  clearTimeout(closing);
  closing = null;
  back.hidden = false;
  again.hidden = false;
  bar.hidden = true;
  say('', null);
};
for (const type of ['keydown', 'pointerdown']) {
  document.addEventListener(type, () => {
    keyboardLast = type === 'keydown';
    keepOpen();
  });
}

// While a link is sent: Continue says so, Cancel and the code hold still
const setBusy = (on) => {
  busy = on;
  for (const [button, state] of [
    [submit, 'aria-busy'],
    [cancel, 'aria-disabled'],
  ]) {
    if (on) {
      button.setAttribute(state, 'true');
    } else {
      button.removeAttribute(state);
    }
  }
  let label = 'Continue';
  if (on) {
    label = pending?.sync ? 'Syncing…' : 'Connecting…';
  }
  submit.textContent = label;
  input.readOnly = on;
};

// The site's check of the code on screen (`reply` null while it runs).
// Continue waits for an account, so a code someone else sent never links
// unseen
let verdict = null;
const codeKey = () => `${service}:${input.value}`;
const named = () => verdict?.key === codeKey() && verdict.reply?.ok === true;

/** The site's request if still live; a dead one is dropped */
const readPending = async () => {
  const { [PENDING_KEY]: stored } =
    await chrome.storage.session.get(PENDING_KEY);
  const live = livePending(stored);
  if (stored && !live) {
    await chrome.storage.session.remove(PENDING_KEY);
  }
  return live;
};

const CHEVRON =
  '<svg aria-hidden="true" class="chev" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>';

/** A logo sized by its shape (popup.css), on its tile */
const paintTile = (box, logo, id) => {
  box.dataset.service = id;
  box.style.background = SERVICES[id].ground;
  logo.className = SERVICES[id].shape;
  logo.src = SERVICES[id].logo;
};

const tile = (id) => {
  const box = document.createElement('span');
  box.className = 'tile';
  const logo = document.createElement('img');
  logo.alt = '';
  box.append(logo);
  paintTile(box, logo, id);
  return box;
};

// The site's word once it has answered with the member's services: a
// service linked from another computer shows here too, and one
// disconnected on the site doesn't. Before that, and while the site sees no
// session, this browser's own links show as they always have, with a line
// asking to sign in when it saw none
const paintList = async () => {
  const links = await readLinks();
  signedOut.textContent =
    links.connections?.signedIn === false ? SIGNED_OUT_MESSAGE : '';
  // Repainted under the viewer as an answer lands: focus stays on its row
  const focused = list.contains(document.activeElement)
    ? document.activeElement.value
    : null;
  list.replaceChildren(
    ...SERVICE_IDS.map((id) => {
      const linked = linkedOf(links, id);
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.className = 'row';
      button.type = 'button';
      button.value = id;
      const text = document.createElement('span');
      text.className = 'txt';
      const name = document.createElement('span');
      name.className = 'nm';
      name.textContent = SERVICES[id].name;
      text.append(name);
      if (linked) {
        const state = document.createElement('span');
        state.className = linked.problem ? 'st warn' : 'st on';
        state.textContent = linked.words;
        text.append(state);
      }
      button.append(tile(id), text);
      button.insertAdjacentHTML('beforeend', CHEVRON);
      row.append(button);
      return row;
    }),
  );
  if (focused) {
    list.querySelector(`button[value='${focused}']`)?.focus();
  }
};

const paint = () => {
  const value = input.value;
  const focused = document.activeElement === input;
  const at = focused ? Math.min(value.length, DIGITS - 1) : -1;
  slots.forEach((slot, index) => {
    const digit = value.charAt(index);
    slot.firstChild.textContent = digit;
    slot.classList.toggle('f', Boolean(digit));
    slot.classList.toggle('on', index === at);
    slot.classList.toggle('cr', index === at && !digit);
  });
  submit.disabled = !isCode(value) || !named();
};

// Built from text nodes: the username is the site's, never markup. Only an
// unreached site is worth asking again: a wrong code counts against the limit
const showVerdict = () => {
  const reply = verdict?.reply;
  account.className = reply === null ? 'body acct wait' : 'body acct';
  retry.hidden = reply?.reason !== 'unavailable';
  if (!verdict) {
    account.replaceChildren();
  } else if (!reply) {
    account.textContent = 'Checking the code…';
  } else if (reply.ok) {
    const name = document.createElement('b');
    name.textContent = reply.username;
    account.replaceChildren('Links to ', name, ' on tvseri.es');
  } else {
    account.replaceChildren();
    otp.classList.add('bad');
    input.setAttribute('aria-invalid', 'true');
    say(message(reply.reason, config()) ?? GENERIC_MESSAGE, 'warn');
  }
  paint();
};

// Not cached, so a refusal (the site down, a limit) is asked again with the
// next code or when the popup reopens
const checkCode = async () => {
  const key = codeKey();
  const code = input.value;
  verdict = { key, reply: null };
  showVerdict();
  const reply = await chrome.runtime
    .sendMessage({ code, service, type: 'check' })
    .catch(() => null);
  // The code or the service changed meanwhile
  if (verdict?.key !== key) {
    return;
  }
  verdict = { key, reply: reply ?? { ok: false, reason: 'unavailable' } };
  showVerdict();
};

// The button hides while it checks: focus goes back to the code
retry.addEventListener('click', () => {
  input.focus();
  checkCode();
});

const checkIfFull = () => {
  // The same code pasted over itself: its answer stands, shown again as the
  // input cleared the note
  if (isCode(input.value) && verdict?.key === codeKey()) {
    showVerdict();
    return;
  }
  if (isCode(input.value)) {
    checkCode();
    return;
  }
  verdict = null;
  showVerdict();
};

/**
 * What the done screen says under its title. Right after a link (`fresh`)
 * nothing has synced yet: the first sync is the viewer's, from its card (How
 * far back, then Sync now); nightly runs follow, but for a service renewed in
 * its own tab, which syncs only at Sync now. A Sync now's link (`synced`)
 * has its sync running on tvseri.es
 */
const doneText = (whose, fresh, synced) => {
  const manual = config().manualSync === true;
  if (synced) {
    return `${whose} is syncing to tvseri.es. Follow it on its card there.`;
  }
  if (fresh) {
    return manual
      ? 'Now pick how far back on its card on tvseri.es and press Sync now. It syncs each time you press it there.'
      : 'Now pick how far back on its card on tvseri.es and run the first sync. After that it syncs every night.';
  }
  return manual
    ? `${whose} syncs to tvseri.es each time you press Sync now on its card there, in Settings → Connected apps.`
    : `${whose} syncs to tvseri.es every night once its first sync has run. Check it or disconnect it in Settings → Connected apps on tvseri.es.`;
};

const showDone = (profile, fresh, synced = false) => {
  show(null);
  showScreen(view);
  pair.hidden = true;
  done.hidden = false;
  back.hidden = false;
  again.hidden = false;
  retry.hidden = true;
  title.textContent = synced
    ? `${config().name} is syncing`
    : `${config().name} is linked`;
  const whose = profile ? `${profile}’s history` : 'Your history';
  doneBody.textContent = doneText(whose, fresh, synced);
  say('', null);
};

// A code from the site arrives filled in with focus on the title, so the
// sentence is read first and no stray Enter agrees
const showPair = () => {
  showScreen(view);
  done.hidden = true;
  pair.hidden = false;
  back.hidden = true;
  // A sync going without Continue asks nothing: it says what it does
  let heading = `Connect ${config().name}?`;
  if (pending?.quiet) {
    heading = `Syncing ${config().name}`;
  } else if (pending?.sync) {
    heading = `Sync ${config().name}?`;
  }
  title.textContent = heading;
  sentence.textContent = disclosure(service, pending?.sync === true);
  // The dev copy says where it sends, so it's never mistaken for the real
  // one. Emptied, not only hidden: the code field's description reads it
  const elsewhere = SITE_ORIGIN !== PRODUCTION_ORIGIN;
  destination.textContent = elsewhere
    ? `Sends to ${new URL(SITE_ORIGIN).host}`
    : '';
  destination.hidden = !elsewhere;
  otp.classList.remove('bad');
  input.removeAttribute('aria-invalid');
  input.value = pending?.code ?? '';
  show(pending?.code ?? null);
  if (pending) {
    title.focus();
  } else {
    input.focus();
  }
  if (pending?.quiet) {
    // The worker checked the code against the account it linked before
    sentence.textContent = syncing(service);
    verdict = {
      key: codeKey(),
      reply: { ok: true, username: pending.username },
    };
    showVerdict();
    return;
  }
  verdict = null;
  checkIfFull();
};

/** Why the last link failed, said once: the popup may have closed before */
const takeFailure = async (id) => {
  const key = failedKey(id);
  const { [key]: reason } = await chrome.storage.session.get(key);
  if (reason) {
    await chrome.storage.session.remove(key);
  }
  return reason;
};

// A site request whose code runs out while it shows is dropped, as Continue
// could only fail on it now, and the list says so: the viewer did nothing,
// so the popup doesn't vanish under them. A link under way is left to answer
let expiring = null;
const expireAt = (request) => {
  clearTimeout(expiring);
  expiring = request
    ? setTimeout(
        async () => {
          if (busy || pending?.code !== request.code) {
            return;
          }
          pending = null;
          const { [PENDING_KEY]: stored } =
            await chrome.storage.session.get(PENDING_KEY);
          if (stored?.code === request.code) {
            await chrome.storage.session.remove(PENDING_KEY);
          }
          await showHome({ text: EXPIRED_MESSAGE, tone: 'warn' });
        },
        request.at + PENDING_TTL_MS - Date.now(),
      )
    : null;
};

// Whether the service screen shows the site's linked state as `open` chose
// it (true: linked, false: the code); null once the viewer has done
// something there, or while it shows a request. An answer landing that
// disagrees turns the screen while it's still untouched
let openedFor = null;

// A pending request for the service wins over its linked state
const open = async (id) => {
  keepOpen();
  service = id;
  for (const node of logos) {
    paintTile(node.parentElement, node, id);
  }
  say('', null);
  await chrome.storage.local.set({ [SERVICE_KEY]: id });
  const request = await readPending();
  pending = request?.service === id ? request : null;
  expireAt(pending);
  const linked = linkedOf(await readLinks(), id);
  const failure = await takeFailure(id);
  openedFor = pending || failure ? null : Boolean(linked);
  if (!pending && linked) {
    showDone(linked.profile, false);
    title.focus();
    return;
  }
  showPair();
  if (failure) {
    say(message(failure, config()) ?? GENERIC_MESSAGE, 'warn');
  }
  // A Sync now the worker runs without Continue: shown as it goes
  if (pending?.quiet) {
    await send(pending.username);
  }
};

// Repainted, as a link may have just landed. `note` says why the popup came
// back here; a fleeting one goes after two seconds
const showHome = async (note) => {
  const from = service;
  service = null;
  openedFor = null;
  pending = null;
  verdict = null;
  show(null);
  clearTimeout(fleeting);
  sayHome(note?.text ?? '', note?.tone);
  if (note?.fleeting) {
    fleeting = setTimeout(() => sayHome('', null), FLEETING_MS);
  }
  await chrome.storage.local.remove(SERVICE_KEY);
  await paintList();
  showScreen(home);
  list.querySelector(`button[value='${from}']`)?.focus();
};

/**
 * Why a site request left while the popup showed it: its code ran out (the
 * card says so with its cancel, or the time has passed), else the site's
 * Cancel
 */
const leftAsExpired = async (request) => {
  const { [OUTCOMES_KEY]: outcomes } =
    await chrome.storage.session.get(OUTCOMES_KEY);
  return (
    liveOutcomes(outcomes)[request.code]?.phase === 'gone' ||
    Date.now() - request.at >= PENDING_TTL_MS
  );
};

// Screens swap in from here on, not as the popup opens (popup.css)
const settled = () =>
  requestAnimationFrame(() => document.body.classList.add('ready'));

const start = async () => {
  // Else the service left open last, so a code typed after a trip to the
  // site lands where it was
  const request = await readPending();
  if (request) {
    await open(request.service);
    return;
  }
  const { [SERVICE_KEY]: last } = await chrome.storage.local.get(SERVICE_KEY);
  if (Object.hasOwn(SERVICES, last ?? '')) {
    await open(last);
    return;
  }
  await showHome();
};

const init = async () => {
  connect();
  // The site's answer lands in storage (below); meanwhile its last one shows
  chrome.runtime.sendMessage({ type: 'connections' }).catch(() => {});
  await start();
  settled();
};

/**
 * The site's answer landed: the list shows it, and an untouched service
 * screen turns to it (linked from elsewhere, or disconnected on the site)
 */
const onConnections = async () => {
  if (service === null) {
    await paintList();
    return;
  }
  if (busy || pending || closing !== null || openedFor === null) {
    return;
  }
  const linked = Boolean(linkedOf(await readLinks(), service));
  if (linked !== openedFor) {
    await open(service);
  }
};

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && CONNECTIONS_KEY in changes) {
    onConnections();
  }
});

// A request from the site while the popup is already open takes the screen.
// One the site cancelled was the popup's reason to be open: it closes with
// it, unless it's sending it (half a link can't be taken back). One whose
// code ran out goes back to the list, saying so. The popup's own removals
// unset `pending` first, so they never land here
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'session' || !(PENDING_KEY in changes) || busy) {
    return;
  }
  const request = livePending(changes[PENDING_KEY].newValue);
  if (request) {
    open(request.service);
    return;
  }
  if (pending && changes[PENDING_KEY].oldValue?.code === pending.code) {
    const left = pending;
    pending = null;
    if (await leftAsExpired(left)) {
      await showHome({ text: EXPIRED_MESSAGE, tone: 'warn' });
      return;
    }
    window.close();
  }
});

list.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) {
    open(button.value);
  }
});
back.addEventListener('click', () => {
  if (!busy) {
    showHome();
  }
});

// The cancelled code is kept as declined, so the card waiting on it hears so.
// The site's request was the popup's reason to be open: it closes with it
cancel.addEventListener('click', async () => {
  if (busy) {
    return;
  }
  if (pending) {
    const { code } = pending;
    pending = null;
    await recordOutcome(code, { phase: 'declined' });
    await chrome.storage.session.remove(PENDING_KEY);
    window.close();
    return;
  }
  await showHome();
});

input.addEventListener('input', () => {
  openedFor = null;
  input.value = input.value.replace(/\D/g, '').slice(0, DIGITS);
  otp.classList.remove('bad');
  input.removeAttribute('aria-invalid');
  say('', null);
  checkIfFull();
});
input.addEventListener('focus', paint);
input.addEventListener('blur', paint);

again.addEventListener('click', async () => {
  openedFor = null;
  await updateResults((results) => {
    const forSite = { ...results[SITE_ORIGIN] };
    delete forSite[service];
    return { ...results, [SITE_ORIGIN]: forSite };
  });
  say('', null);
  showPair();
});

/**
 * Sends the code on screen: Continue's link, or a Sync now the worker runs
 * without it (`quiet`), which this joins. A failed link keeps the site's
 * request, so the viewer can sign in to the service and try again; a quiet
 * one then asks for Continue
 */
const send = async (username) => {
  openedFor = null;
  setBusy(true);
  say('', null);
  const request = pending?.code === input.value ? pending : null;
  const reply = await chrome.runtime
    .sendMessage({ code: input.value, service, type: 'link', username })
    .catch(() => null);
  setBusy(false);
  const result = reply || { ok: false, reason: 'no-reply' };
  if (result.ok) {
    // The worker dropped the site's request; unset at once, so its removal
    // landing now can't send the popup home
    pending = null;
    showDone(result.profile, !request?.sync, request?.sync === true);
    title.focus();
    if (request) {
      // Now, as Chrome may close the popup first, on a click elsewhere
      await chrome.storage.local.remove(SERVICE_KEY);
      closeSoon();
    }
    return;
  }
  // Said here, so not again when the popup next opens
  await takeFailure(service);
  // The site let go of the request while it was sent: the failure is moot,
  // and the list says why it shows
  const held = request ? await readPending() : null;
  if (request && held?.code !== request.code) {
    await showHome(
      (await leftAsExpired(request))
        ? { text: EXPIRED_MESSAGE, tone: 'warn' }
        : { fleeting: true, text: CANCELLED_MESSAGE },
    );
    return;
  }
  // A Sync now that went without Continue now asks for it (the worker
  // said so in the request): the consent screen, then why it failed
  if (request?.quiet) {
    pending = held;
    showPair();
  }
  // The code died after its check (spent, expired, revoked)
  if (result.reason === 'bad-code') {
    verdict = { key: codeKey(), reply: result };
    showVerdict();
    return;
  }
  otp.classList.add('bad');
  input.setAttribute('aria-invalid', 'true');
  say(message(result.reason, config()) ?? GENERIC_MESSAGE, 'warn');
};

const link = () => {
  if (busy || !isCode(input.value) || !named()) {
    return;
  }
  send(verdict.reply.username);
};

form.addEventListener('submit', (event) => {
  event.preventDefault();
  link();
});

init();
