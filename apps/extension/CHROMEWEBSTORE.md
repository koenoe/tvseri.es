# Chrome Web Store

What the Developer Dashboard needs on each release. The permissions and
their reasons are the README's (Permissions); the store package leaves
every `.md` file out.

## Version history

### 0.5.7 (13 Dec 2026)

- When no streaming service is connected, the toolbar icon now shows a muted, off-white disabled mark; when connected, it lights up white with a cyan dot to match tvseri.es.
- No new permissions.

**Dashboard changes:** none. CI uploads the updated icons with the package.

### 0.5.6 (5 Dec 2026)

- The popup and the toolbar icon show the services connected to your
  tvseri.es account, including ones you connected on another computer, and
  stop showing one you disconnected on tvseri.es.
- Until tvseri.es has answered, or when it can't see that you're signed in,
  they show the services connected from this browser, as before, with a
  line asking you to sign in to tvseri.es to see every computer's
  connections.
- No new permissions.

**Dashboard changes:** the `https://www.tvseri.es/*` host permission's
justification adds "and reads which services your tvseri.es account has
connected, with your tvseri.es sign-in, so the popup and the toolbar icon
show them". No change to the data-use disclosures: nothing new leaves the
browser, and the request carries only tvseri.es's own sign-in cookie.
