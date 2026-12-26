// Supabase-backed accounts. Everything here degrades gracefully: if the network
// is down or the project is unreachable the app keeps working from localStorage.
import { createBackend, type Session } from "./backend";
import { resetAll } from "./srs";

export const SUPABASE_URL = "https://vmfgemksmbcmwipvvyxh.supabase.co";
export const SUPABASE_KEY = "sb_publishable_VpcThUaQF-oMgpeLu02bXw_zf-KnkRd";

// detectSessionInUrl: a reset email sent before the token-hash link below links back here with
// the tokens in the hash, and auth-js only turns them into a session when it is allowed to look.
// A gateway's own error page (a 429 "Too Many Requests" or a 5xx HTML page in front of GoTrue) is
// not JSON: auth-js failed to parse it and threw an AuthUnknownError with neither status nor code,
// so the sign-in banner said "服务器出了点问题" without the number that the same page shows on a
// refused progress write. The page is rewritten here into the JSON shape auth-js reads, keeping
// the status, so a 5xx becomes a retryable error with its status and a 429 an API error coded "429".
// Only /auth/v1/ answers: PostgREST writes already carry their status (saveProgress).
async function fetchWithGatewayStatus(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const refresh = url.includes("/auth/v1/token") && url.includes("grant_type=refresh_token");
  if (refresh && Date.now() < throttledUntil) return gatewayAnswer(429, { status: 503 });
  const res = await fetch(input, init);
  if (res.ok || res.status < 400) return res;
  // GoTrue itself refused this device's refresh token (revoked by a password change or a sign-out of every
  // device elsewhere): the SIGNED_OUT auth-js raises for it, now or once the access token has run out, is the
  // server's doing and not the learner's (see sessionEnded below). Not a gateway's 429 or 5xx
  // ...and GoTrue's own answer only (JSON with its error_code): a WAF's 403 page or an API gateway's 401
  // "Invalid API key" is no word on the password. Nor a refusal auth-js survives: with the access token still
  // running it keeps the session (a refresh ahead of expiry), and the next SIGNED_OUT may be a sign-out asked
  // for in another tab, which clears the sign-out mark before this tab hears of it
  let refused = false;
  if (refresh && [400, 401, 403].includes(res.status) && /json/i.test(res.headers.get("content-type") || "")) {
    try {
      const why = await res.clone().json() as { error_code?: unknown; error?: unknown };
      refused = typeof why?.error_code === "string" || why?.error === "invalid_grant";
      const token = String(JSON.parse(String(init?.body)).refresh_token || "");
      const stored = JSON.parse(localStorage.getItem(AUTH_STORE) || "null");
      const kept = stored?.refresh_token === token && Number(stored.expires_at) * 1000 > Date.now();
      if (refused && !kept) refusedToken = token;
    } catch { /* not ours to judge */ }
  }
  // ...and auth-js drops the session on every refused refresh but the usual 5xx, so a throttled one (429, a classroom
  // behind one router), a WAF's page or a gateway's "Invalid API key" signed the learner out without a word while
  // the session was still good. Such an answer is handed over as a 503: the session stays and is refreshed later
  const retried = res.status >= 500 && res.status <= 504 || res.status >= 520 && res.status <= 530; // the ones auth-js tries again
  if (refresh && res.status === 429) throttledUntil = Date.now() + 10000 + Math.random() * 12000;
  if (refresh && !refused && !retried) return gatewayAnswer(res.status, { status: 503 });
  if (!url.includes("/auth/v1/") || /json/i.test(res.headers.get("content-type") || "")) return res;
  return gatewayAnswer(res.status, { status: res.status, statusText: res.statusText });
}
const gatewayAnswer = (code: number, how: ResponseInit) => new Response(JSON.stringify({ msg: "gateway error " + code, error_code: String(code) }), { ...how, headers: { "content-type": "application/json" } });
// ...and a throttled refresh is not asked again at once: auth-js tries a 503 eight times in half a minute, every
// device behind the same router did, and each try counted against the limit they share. The last of the eight, after
// some 25 s, is past this wait
let throttledUntil = 0;

// the refresh token GoTrue last refused, and the one this tab's session holds: a SIGNED_OUT is the server's
// doing only while the two are the same (a later sign-in brings a token of its own)
let refusedToken = "", heldToken = "";

const ss = {
  get(k: string) { try { return sessionStorage.getItem(k) || ""; } catch { return ""; } },
  set(k: string, v: string) { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch { /* ignore */ } },
};

// ---- a password-reset link that waits for a press ----
// The reset mail used to link to GoTrue's own GET /verify, which spends the account's one recovery
// token on the first request: a mail scanner (Microsoft Safe Links and the like) opened the link
// before the learner did, who then landed on #error=access_denied&error_code=otp_expired and could
// never reset. The mail now carries the token's hash to this page instead — the dashboard's template
// is {{ .SiteURL }}/?view=account&ui=<lang>&reset={{ .TokenHash }} (supabase/templates/), so the parameter's name is fixed on both
// sides — and opening that spends nothing: the account panel offers one button, which a scanner never
// presses, and the press redeems the hash (redeemResetLink). The hash is read here, before the client
// is made and before App reads the address, kept in this tab's sessionStorage alone, and taken out of
// the address bar at once, so no bookmark, shared address or later request carries a live token.
const RESET_KEY = "ketiklab-reset";
// what this load's address brought: the hash, "" for a value that is no token at all, null for none.
// GoTrue's token hash is hex (sha224, 56 characters, with "pkce_" in front in the PKCE flow): anything
// else was cut short or edited on its way, and is said as an invalid link (urlError below) instead of
// being offered
const resetLanding = (() => {
  let p: URLSearchParams;
  try { p = new URLSearchParams(location.search); } catch { return null; }
  if (!p.has("reset")) return null;
  const h = p.get("reset") || "";
  p.delete("reset");
  const rest = p.toString();
  try { history.replaceState(null, "", location.pathname + (rest ? "?" + rest : "") + location.hash); } catch { /* ignore */ }
  return /^[\w-]{16,128}$/.test(h) ? h : "";
})();
// a newer link replaces the hash kept from an earlier load of this tab: this one, a malformed one, or
// one of the old kind opened since (#access_token=…, or #error=… for a dead one), which is not to be
// offered a stale button beside it
const oldKindLink = (() => { try { return /^#(access_token=|error)/.test(location.hash); } catch { return false; } })();
let resetHash = resetLanding ?? (oldKindLink ? "" : ss.get(RESET_KEY));
if (resetLanding !== null || oldKindLink) ss.set(RESET_KEY, resetHash);

// ---- a sign-in link of another account, opened over this tab's session ----
// auth-js takes the link's session during createClient below and writes it over the stored one: the account
// signed in here lost its last minute of practice, which autoPush had not sent yet (the tab unloading for the
// link's page cannot finish a push), and the device then belonged to an account that never got it. signOut()
// pushes first, bounded; a link did not. So when the stored session is another account's than the link's, and
// this device is linked to that account, the link is held back for one load: taken out of the address before
// the client is made, the stored session pushes (5 s at most, as signOut's push), and the page reloads with
// the link put back, which then signs in as before. Only once per link (the tag in this tab's sessionStorage),
// so a push that fails or never answers cannot hold the link up twice
const AUTH_STORE = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
const HELD_KEY = "ketiklab-link-held";
// the stored session's refresh token: auth-js refreshes a stored session that has run out during createClient,
// before this tab hears of it, and a refusal then is this session's (sessionEnded above)
try { heldToken = String(JSON.parse(localStorage.getItem(AUTH_STORE) || "null")?.refresh_token || ""); } catch { /* none */ }
const heldLink = (() => {
  try {
    const h = location.hash;
    if (!h.includes("access_token=")) return "";
    const tok = new URLSearchParams(h.slice(1)).get("access_token") || "";
    const tag = tok.slice(-24);
    if (!tag || ss.get(HELD_KEY) === tag) return "";
    const sub: unknown = JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub;
    const stored: unknown = JSON.parse(localStorage.getItem(AUTH_STORE) || "null")?.user?.id;
    if (typeof stored !== "string" || !stored || stored === sub || localStorage.getItem("ketiklab-sync-uid") !== stored) return "";
    ss.set(HELD_KEY, tag);
    history.replaceState(null, "", location.pathname + location.search);
    return h;
  } catch { return ""; }
})();

export const supabase = createBackend(SUPABASE_URL, SUPABASE_KEY, fetchWithGatewayStatus);

// member_until / ref_code are no longer read (the membership page is unused): optional so nothing else has to change
export type Profile = { id: string; name: string; member_until?: string | null; ref_code?: string | null };
export type ProgressBlob = Record<string, unknown>;
export type SyncNote = "restored" | "merged" | "switched" | "signedout" | "signedout-unpushed" | "";

// ---- steering App to the account view ----
// A recovery link lands on the home view, and so does the reload a restore ends
// with. App subscribes once and switches to the account panel when asked.
let accountWanted = false;
const accountWatchers = new Set<() => void>();
function wantAccount() {
  accountWanted = accountWatchers.size === 0;
  accountWatchers.forEach(f => f());
}
export function onAccountWanted(f: () => void): () => void {
  accountWatchers.add(f);
  if (accountWanted) { accountWanted = false; f(); }
  return () => { accountWatchers.delete(f); };
}

// One-shot messages that must outlive a reload: what the last sync did, and the
// reason Supabase put in the hash when a link was dead (read before auth-js strips
// the URL; a dead link never becomes a session, so nothing else would report it).
const NOTE_KEY = "ketiklab-sync-note";
let note = ss.get(NOTE_KEY) as SyncNote;
ss.set(NOTE_KEY, "");
// the code, never error_description: that text is whatever the link carried, and it used
// to be printed on the account page as if the site had said it. A reset link whose hash is
// no token (resetLanding above) is said as an invalid link the same way
let urlError = (() => {
  try {
    const p = new URLSearchParams(location.hash.slice(1));
    // a code is a short snake_case token; anything else in these parameters is text someone put
    // in the link, and is reported as an invalid link without being shown
    const code = p.get("error_code") || p.get("error") || (p.get("error_description") ? "link_error" : "");
    return code && !/^[a-z_]{1,40}$/.test(code) ? "link_error" : code;
  } catch { return ""; }
})() || (resetLanding === "" ? "link_error" : "");
// ---- signed out by the server ----
// After a password change GoTrue ends the account's other sessions: each of those devices kept practising, its
// refresh was refused within the hour, auth-js dropped the session and raised SIGNED_OUT, and nothing said so —
// the sidebar looked the same, and the practice since stayed on the device without a word about the sync that
// had stopped. That sign-out is told apart from one the learner asked for (signOut() sets OUT_KEY first; another
// tab's sign-out arrives without a refusal here) and leaves a notice that outlives reloads, until a sign-in or
// the learner's dismissal. Device-local; the tab that heard the refusal writes it, the others read it (storage)
const ENDED_KEY = "ketiklab-session-ended";
const endedWatchers = new Set<(ended: boolean) => void>();
export function sessionEnded(): boolean { try { return localStorage.getItem(ENDED_KEY) === "1"; } catch { return false; } }
function setSessionEnded(on: boolean) {
  if (sessionEnded() === on) return;
  try { if (on) localStorage.setItem(ENDED_KEY, "1"); else localStorage.removeItem(ENDED_KEY); } catch { /* ignore */ }
  endedWatchers.forEach(f => f(on));
}
export function dismissSessionEnded() { setSessionEnded(false); }
export function onSessionEnded(f: (ended: boolean) => void): () => void {
  endedWatchers.add(f);
  return () => { endedWatchers.delete(f); };
}
try { window.addEventListener("storage", e => { if (e.key === ENDED_KEY) endedWatchers.forEach(f => f(sessionEnded())); }); } catch { /* no window */ }

export function noteAfterReload(n: SyncNote) { ss.set(NOTE_KEY, n); }
export function takeNote(): SyncNote { const n = note; note = ""; return n; }
export function takeUrlError(): string { const e = urlError; urlError = ""; return e; }
// a reset link asks for the panel too: its template names ?view=account, and this holds without it
if (note || urlError || resetLanding) wantAccount();

// ---- password recovery ----
// auth-js announces PASSWORD_RECOVERY exactly once, during the initialisation that
// createClient just started, and only to listeners that already exist. Kept in
// sessionStorage as well, because linking this device to the account may reload.
const RECOVERY_KEY = "ketiklab-recovery";
let recovery = ss.get(RECOVERY_KEY) === "1";
// ...and on the device, bound to the account and to a day: sessionStorage alone kept the recovery in the tab
// that pressed the reset card, while the session it brought is in localStorage and so in every tab. That tab
// closed before 保存新密码, every other tab (and every later one) was signed in with a password the learner did
// not know and no form to set one; the signed-in card has no change-password entry, so the only way on was to
// sign out and ask for another mail. Another tab, or this one reopened, takes the recovery up when it finds the
// same account signed in (adoptRecovery, on INITIAL_SESSION). Nothing here grants more than the session does —
// a session of that account could set its password anyway — and a sign-out, the save, 先不改 or another
// account's link ends it on the device as it ends it in the tab. Not a synced or backed-up key
const RECOVERY_LS = "ketiklab-recovery-uid";
const RECOVERY_TTL_MS = 24 * 3600 * 1000;
function keepRecovery(uid: string | undefined) {
  try { if (uid) localStorage.setItem(RECOVERY_LS, JSON.stringify({ uid, until: Date.now() + RECOVERY_TTL_MS })); } catch { /* ignore */ }
}
function adoptRecovery(uid: string | undefined) {
  if (recovery) return;
  try {
    const raw = localStorage.getItem(RECOVERY_LS);
    if (!raw) return;
    const v = JSON.parse(raw) as { uid?: unknown; until?: unknown } | null;
    // another account's, or past its day: the account it named is no longer the one signed in here (one session per device)
    if (!v || typeof v.uid !== "string" || typeof v.until !== "number" || v.until < Date.now() || v.uid !== uid) {
      if (uid) localStorage.removeItem(RECOVERY_LS);
      return;
    }
    recovery = true; ss.set(RECOVERY_KEY, "1");
  } catch { try { localStorage.removeItem(RECOVERY_LS); } catch { /* ignore */ } }
}
export function recoveryPending() { return recovery; }
// This load is about a password reset: a reset link brought now (good or malformed) or kept by this tab, a
// recovery this tab has under way, or a mail of the old kind landing with its tokens (#…&type=recovery).
// App holds back its first-visit language dialog while the account panel shows for it: on a new device the
// dialog opened over the reset card and the new-password form, which is all the learner came for
const resetVisitAtLoad = resetLanding !== null || resetHash !== "" || recovery
  || (() => { try { return new URLSearchParams(location.hash.slice(1)).get("type") === "recovery"; } catch { return false; } })();
export function resetVisit() { return resetVisitAtLoad; }
export function finishRecovery() { recovery = false; ss.set(RECOVERY_KEY, ""); try { localStorage.removeItem(RECOVERY_LS); } catch { /* ignore */ } }
export async function updatePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

/** Whether this tab holds a reset link not used yet (resetLanding above). */
export function resetLinkPending() { return resetHash !== ""; }
function dropResetLink() { resetHash = ""; ss.set(RESET_KEY, ""); }
// a second press while the first request is still out (its 15 s wait over) waits for the same answer:
// two requests would spend the token with one and report the other as a dead link beside the new form
let redeeming: Promise<"spent" | "dead" | "gone"> | null = null;
/** The reset link's button on the account panel. verifyOtp saves the session and announces
 *  PASSWORD_RECOVERY before it returns, so the recovery here and the panel's new-password form take
 *  over as for a link of the old kind, guards and all: the session came from a link, so a device
 *  linked to another account, or one where this account's password was never typed, keeps its records
 *  until the learner chooses. "dead": GoTrue no longer knows the token (otp_expired — used, past its
 *  hour, or voided by a newer mail) and the hash is dropped; spent, it is dropped too. "gone": this tab
 *  holds no link any more — a sign-out started meanwhile, or a recovery in another window, took it —
 *  and nothing was asked of GoTrue: the link may well be good, and "已失效" would send the learner after
 *  a new mail that voids it. Anything else (offline, a 5xx, a 429, the start-up sign-out not answering)
 *  is thrown with the hash kept for another press. */
export function redeemResetLink(): Promise<"spent" | "dead" | "gone"> {
  return redeeming ??= (async (): Promise<"spent" | "dead" | "gone"> => {
    if (!resetHash) return "gone";
    // auth-js holds back the events raised while its start-up is under way and delivers them when it ends: a press
    // during it saved the session and took the card down with no PASSWORD_RECOVERY yet, so no form until later.
    // The start-up goes first, and the event comes before verifyOtp returns, as said above
    await supabase.auth.initialize();
    // the unfinished sign-out this page finishes at start-up (outAtStart below) goes first too: answering after the
    // redeemed session was saved, it would take that session with it, and the one token would be spent for
    // nothing. Bounded, as signOut() bounds its own push; one that has not answered by then is reported as no
    // answer, with the link kept for a later press, rather than raced with the token
    const over = await Promise.race([outAtStart.then(() => true), new Promise<boolean>(r => setTimeout(() => r(false), 5000))]);
    // its own code: nothing reached GoTrue, so the panel can say the link is unused (Account.tsx redeemReset)
    if (!over) throw Object.assign(new Error("server did not respond"), { code: "reset_link_kept" });
    // read after the waits: a sign-out started during them took the link
    const token_hash = resetHash;
    if (!token_hash) return "gone";
    const { error } = await supabase.auth.verifyOtp({ token_hash, type: "recovery" });
    // a gateway's own 403 page carries its status as its code (fetchWithGatewayStatus): that link may still be good
    if (error && (error.code === "otp_expired" || (!error.code && error.status === 403))) { dropResetLink(); return "dead"; }
    if (error) throw error;
    dropResetLink();
    return "spent";
  })().finally(() => { redeeming = null; });
}

let session: Session | null = null;
// a sign-up confirmation link also arrives with tokens in the hash; that sign-in
// should land on the account page rather than silently on the home view
let fromLink = (() => { try { return location.hash.includes("access_token="); } catch { return false; } })();
// auth-js clears the hash with location.hash = "", which pushes a history entry: the link's own
// entry stays behind it, and Back onto it reloaded (see the hashchange listener) and signed in
// with the same tokens again, so Back never left the page while the token lived (about an hour)
const LINK_SEEN = "ketiklab-link-seen";
const linkTag = (h: string) => { try { return (new URLSearchParams(h.slice(1)).get("access_token") || "").slice(-24); } catch { return ""; } };
const thisLink = fromLink ? linkTag(location.hash) : "";
// every link this tab has used, not only the last: with two emailed links opened in the same
// tab, Back onto the first one's entry signed in with its tokens once more
const seenLinks = () => ss.get(LINK_SEEN).split(",").filter(Boolean);
if (fromLink && thisLink && !seenLinks().includes(thisLink)) ss.set(LINK_SEEN, [...seenLinks(), thisLink].join(","));
// A session that came out of the URL was not typed in here: anyone can put their own
// tokens in a link and send it round. Nothing on this device is joined to such a
// session until the learner presses 立即同步 (Account checks this before linking).
// The mark is the other way round and durable: the uid whose password was typed on
// this device. An in-memory "came from a link" flag was lost on the next load (auth-js
// keeps the session and re-emits SIGNED_IN with no hash), and a second tab never had it.
const TYPED_KEY = "ketiklab-typed-uid";
export function sessionTyped(uid: string) { try { return localStorage.getItem(TYPED_KEY) === uid; } catch { return false; } }
// set by signOut() before its push, cleared by the SIGNED_OUT that ends it (see below)
const OUT_KEY = "ketiklab-signing-out";
function markTyped(uid: string | undefined) { try { if (uid) localStorage.setItem(TYPED_KEY, uid); } catch { /* ignore */ } }
// a dead link's hash stays for 刷新重试: the SIGNED_OUT that finishes a pending sign-out (the
// shared-computer case) used to tidy it away, and the reload had nothing to retry. Over once a
// link or a typed sign-in gets a session, which tidies the URL as before
let keepHash = false;
function tidyUrl() {
  if (keepHash) return;
  try { if (/#(access_token|error)|#$/.test(location.href)) history.replaceState(null, "", location.pathname + location.search); } catch { /* ignore */ }
}
// auth-js validates a stored session by the presence of its keys only: a hand-edited
// sb-*-auth-token with "user": null passed, and the account panel's session.user.email then
// blanked the page on every visit until site data was cleared. A session without a user is none.
export const withUser = (s: Session | null) => (s && s.user ? s : null);
// A sign-out ends a reset link not used yet, as it ends a recovery: on a shared computer the next learner
// must not find someone else's link one press away. Not the sign-outs this page's own start-up makes —
// auth-js dropping a dead stored session, the unfinished sign-out finished below (outAtStart) — which
// are older than a link this load brought, and would take it with them before its card ever showed.
// A link kept from an earlier load of this tab is not shielded: the unfinished sign-out may be one asked
// for in another tab that closed before it was done, and the link is not to outlive it. A reload after a
// press reported as no answer (redeemResetLink) can therefore lose the link; the mail's link opens it again
let resetShield = !!resetLanding;
let initialSeen: () => void = () => {};
const initialSession = new Promise<void>(resolve => { initialSeen = resolve; });
supabase.auth.onAuthStateChange((event, s) => {
  session = withUser(s);
  // auth-js reports the stored session after the sign-outs of its own start-up
  if (event === "INITIAL_SESSION") initialSeen();
  // a recovery begun in another tab, or in this one before it was closed, with its new password not saved yet
  // (keepRecovery above). Not over a link this load brought: that link's own events decide
  if (event === "INITIAL_SESSION" && s?.user && !fromLink) adoptRecovery(s.user.id);
  // a recovery under way, from this tab's button or from a link used in another window (auth-js tells every
  // window), is the newest the account has: a reset link this tab still holds is that one, spent, or an older one
  // that the newer mail voided. Kept, its card would come back once the new password was saved, one press from "已失效"
  if (event === "PASSWORD_RECOVERY") { recovery = true; ss.set(RECOVERY_KEY, "1"); keepRecovery(s?.user?.id); dropResetLink(); }
  if (event === "SIGNED_IN" || event === "PASSWORD_RECOVERY") keepHash = false;
  // a sign-out from another tab ends a password recovery too, or the form stayed up
  // for the next, ordinary sign-in and the sync effect kept returning early
  // read before the line below clears the mark: a sign-out this device asked for is no news
  if (event === "SIGNED_OUT") { let asked = false; try { asked = !!localStorage.getItem(OUT_KEY); } catch { /* ignore */ } if (refusedToken && refusedToken === heldToken && !asked) setSessionEnded(true); refusedToken = ""; }
  // a session again (a sign-in here or in another tab): the notice is over
  if (session) { heldToken = session.refresh_token; if (refusedToken !== heldToken) refusedToken = ""; setSessionEnded(false); }
  if (event === "SIGNED_OUT") { finishRecovery(); if (!resetShield) dropResetLink(); try { localStorage.removeItem(TYPED_KEY); localStorage.removeItem(OUT_KEY); } catch { /* ignore */ } }
  // ...and so does the new password saved in any window: auth-js tells every tab and installed window of the
  // site about a recovery, and each showed the form, but only the window that saved ended it. The others
  // kept the form (and held back their sync), and the same password typed there again was refused as
  // "新密码不能和原密码相同". The app changes nothing else of the user, so USER_UPDATED is that save
  // ...and the save ends a reset link the tab still holds, as the start of the recovery does (above): a window
  // that opened the same link after its press never heard of that recovery (auth-js tells the windows open at
  // the time), kept its card through the save, and one press there said "已失效" to a learner who had just reset
  // the password. A link still good (a newer mail's, or another learner's on a shared computer) goes too: the
  // press alone spends a token, so its mail opens it again
  if (event === "USER_UPDATED") { finishRecovery(); dropResetLink(); }
  // the link signed in: an unfinished sign-out from before it is over (see below)
  // a link that signs in is a new session: a password recovery an earlier link left
  // unfinished in this tab is not its (the New-password form showed for the next
  // account's link, and the sync waited behind it)
  if (event === "SIGNED_IN" && fromLink) finishRecovery();
  if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && fromLink)) { fromLink = false; try { localStorage.removeItem(OUT_KEY); } catch { /* ignore */ } wantAccount(); }
  // the link's token was rejected or could not be checked: auth-js keeps whatever session it had (none, or
  // the one a sign-out never finished) and reports nothing. Said on the account page; the hash stays so a
  // reload retries the link; a sign-out still pending is finished now (this device only, as signOut() ends it)
  if (event === "INITIAL_SESSION" && fromLink && (!s || s.access_token.slice(-24) !== thisLink)) {
    fromLink = false; urlError = "link_failed"; keepHash = true; wantAccount();
    try { if (localStorage.getItem(OUT_KEY)) void supabase.auth.signOut({ scope: "local" }).catch(() => { /* offline: the mark stays */ }); } catch { /* ignore */ }
    return;
  }
  tidyUrl();
});
// a sign-out the page did not live to finish — the tab closed during the push in signOut(), or
// 合并到本机 reloaded the page first — is finished on the next load instead of leaving the
// account signed in on a shared computer; a sign-in link opened since then wins over it
// ...on this device only, as signOut() ends it (scope local)
// ...and kept, so that a reset link redeemed meanwhile waits for it (redeemResetLink)
const outAtStart: Promise<unknown> = (() => {
  try {
    if (localStorage.getItem(OUT_KEY) && !fromLink) return supabase.auth.signOut({ scope: "local" }).catch(() => { /* offline: the mark stays and the next load tries again */ });
  } catch { /* ignore */ }
  return Promise.resolve();
})();
// the start-up is over once auth-js has reported the stored session and that sign-out has answered:
// from then on a sign-out ends a reset link this load brought, as it ends one kept from before
void Promise.all([initialSession, outAtStart]).then(() => { resetShield = false; });

/** Whether this account is still the one signed in here: a sync that outlives a sign-out from
 *  another tab must not report success, or link the device, over the sign-in form. */
export function signedInAs(uid: string): boolean { return session?.user.id === uid; }

/** The session auth-js still keeps in storage: offline past the token's expiry it reports none (INITIAL_SESSION
 *  null, after ~25 s of retries) yet keeps it, and refreshes it once the connection is back. */
export function storedSession(): Session | null { try { return withUser(JSON.parse(localStorage.getItem(AUTH_STORE) || "null")); } catch { return null; } }
export async function currentSession(): Promise<Session | null> {
  // offline with an expired token auth-js retries the refresh for ~25 s before answering; the panel shows what is
  // known after 3 s, and onAuthStateChange (Account.tsx) delivers the session when the refresh later succeeds
  const got = supabase.auth.getSession().then(({ data }) => withUser(data.session ?? null), () => null);
  // ...and that is the stored session while auth-js has not reported one: offline with an expired token the
  // panel showed the sign-in form after 3 s although the session was still on the device
  return Promise.race([got, new Promise<Session | null>(r => setTimeout(() => r(session ?? storedSession()), 3000))]);
}

export async function signUp(email: string, password: string, name: string) {
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { data: { name } },
  });
  if (error) throw error;
  // with confirmation on, an address that already has an account comes back as a placeholder user
  // (no identities, no session) and nothing is sent: its random id is nobody's, and marking it
  // typed put it over the uid of the sign-up before it, so that account's own confirmation link
  // then looked like a stranger's (the panel asked for 立即同步 instead of linking the device)
  if (data.session || data.user?.identities?.length) markTyped(data.user?.id);
  return data;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  markTyped(data.user?.id);
  // a password typed now is a newer wish than an unfinished sign-out from before
  try { localStorage.removeItem(OUT_KEY); } catch { /* ignore */ }
  return data;
}

// onUnpushed: called before the session goes when the final push did not land and the device holds what the
// account may lack, so the panel can say so on the sign-in form that follows (the reload path says it by its note)
export async function signOut(onUnpushed?: () => void) {
  // a reset link not used yet goes too, here and not only on the SIGNED_OUT: a revocation that fails with the
  // session kept, or never answers, ends in a reload without that event (below), and the next learner would
  // find the button waiting
  finishRecovery(); dropResetLink();
  try { localStorage.setItem(OUT_KEY, "1"); } catch { /* ignore */ }
  // the last minute of typing sits on this device until autoPush's next tick; a sign-out
  // followed by "use the cloud copy only" for another account used to drop it. Bounded,
  // so an outage does not hold the sign-out; offline, the data stays here as before.
  const uid = session?.user.id;
  let unpushed = false;
  if (uid && linkedUid() === uid) {
    // ...and with a ticket like every other push: a mount read still held when 退出登录 was pressed came
    // back after this write and wrote its stale merge over it, dropping a star another device had just pushed.
    // autoPush stands aside meanwhile (the tab hidden right after 退出登录 fires it): taking the newer
    // ticket, it ended this push before its write, and its own write was refused once the session was gone
    // ...under a flag of its own: borrowing autoPush's `pushing`, an autoPush already in flight when
    // 退出登录 was pressed (the minute tick on a slow read) cleared it in its finally, the tab hide that
    // followed started another autoPush, and this push returned before its write all the same
    // ...and the panel's mount push does not stand aside: 退出登录 pressed while the panel still
    // waited on its profile read, the mount push started afterwards with the newer ticket, this
    // push came back from its read superseded and wrote nothing, and the mount push's own write
    // was refused once the session was gone — nothing written, and the next account's 只用云端记录
    // dropped the device's last minute. So the ticket is taken before the flag goes up, and a push
    // that starts while it is up shares the ticket (pushTicket): it can neither end this push nor be
    // ended by it, and its write either lands before the logout with the same device state or is refused
    const wanted = pushTicket();
    signOutPush = true;
    try { await Promise.race([pushProgress(uid, undefined, false, wanted), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 5000))]); }
    // not pushed (a 503, offline, a read past the 5 s bound): nothing is lost on this device, but the session goes all
    // the same and the learner was told nothing — the last minute of practice was on this device alone, and the next
    // account's 只用云端记录 here deleted it. Said when the device holds anything the last landed push did not carry,
    // as the persisted push record tells it: lastPushed is "" until a push lands in this page load, so comparing
    // with it warned after any reload whose mount push had failed, with nothing practised since the last one
    catch { unpushed = unsyncedProgress(); }
    finally { signOutPush = false; }
  }
  if (unpushed) onUnpushed?.();
  // offline with a token past its expiry auth-js cannot refresh and returns the error with the session kept (with
  // a live token it drops the session itself before returning the error): 退出登录 was pressed, so the session goes
  // from this device either way. Dropped from storage and the page reloaded; the sign-out mark stays, and the next
  // load tries the server again. Without this the card came back in silence and the next tick synced on.
  // ...and bounded like every other request (15 s): a revocation that never answered held the
  // card on 正在退出… with the session kept and the next tick syncing on
  // ...and it ends this device's session only (scope local): the default scope, global, revoked every
  // session of the account, so 退出登录 on a shared computer signed the learner's phone and laptop out too
  let failed = false;
  try {
    const res = await Promise.race([supabase.auth.signOut({ scope: "local" }), new Promise<{ error: unknown }>(r => setTimeout(() => r({ error: new Error("timeout") }), 15000))]);
    failed = !!res.error;
  } catch { failed = true; }
  const key = AUTH_STORE;
  // ...and the reload comes back to the account panel, where the sign-in form says what happened: it used
  // to land on the learn view, and nothing told the learner that the sign-out they waited 15 s for took
  try { if (failed && localStorage.getItem(key)) { localStorage.removeItem(key); ss.set(NOTE_KEY, unpushed ? "signedout-unpushed" : "signedout"); location.reload(); } } catch { /* ignore */ }
}

export async function resetPassword(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: "https://ketiklab.com/",
  });
  if (error) throw error;
}

/** null: the account has no profile row. undefined: could not ask — the two used to be one null, and a
 *  merge into an account whose profile read had failed wrote "" over the name its row held. */
export async function loadProfile(userId: string): Promise<Profile | null | undefined> {
  const { data, error } = await supabase
    .from("profiles").select("id,name").eq("id", userId).maybeSingle();
  if (error) return undefined;
  if (!data) return null;
  // a name that is no string (a row written by hand or by another client) reached
  // profileName.trim() in the App and emptied #root on every visit to the panel
  // ...and a name is at most the 24 characters the field takes: a row written by another client
  // put a 100 000-char name in the sidebar and in ketiklab-name (the field's maxLength only
  // limits typing), and the next push left it out while the device kept showing it
  const row = data as { name?: unknown };
  return { ...(data as Profile), name: typeof row.name === "string" ? row.name.slice(0, NAME_CHARS) : "" };
}

// The query builders resolve with { error } rather than throwing; the writes here
// throw instead, so a caller's "saved" message can only follow a clean write.
export async function saveName(userId: string, name: string) {
  // cut where it is read (loadProfile) and where it is written: a name an older build stored on this
  // device beyond the field's 24 characters went to the profiles row whole
  const { error, status } = await supabase.from("profiles").upsert({ id: userId, name: name.slice(0, NAME_CHARS) }, { onConflict: "id" });
  // named as saveProgress names its refusals: thrown raw, a gateway's 429 ("API rate limit exceeded")
  // was read by humanError as the e-mail sending limit, and a 503 page as whatever words it held
  if (error) throw Object.assign(new Error("cloud write failed: " + (/<[a-z!/]/i.test(error.message) ? "html body" : error.message)), { code: error.code || (status >= 400 ? String(status) : undefined) });
}

/** Whole-progress blob; one row per account. "No row yet" and "could not ask" are
 *  kept apart: the first lets a device upload over the account, the second must not. */
// ...and the row's updated_at as read (`ver`): the version a write of a merge built on this read is conditional on
// (saveProgress). null: no row. undefined: the answer carried none, and the write is the plain upsert it used to be
export async function loadProgress(userId: string): Promise<{ ok: true; data: ProgressBlob | null; ver?: string | null } | { ok: false; error: string; code?: string }> {
  // the read has the write's guard (saveProgress): with no session auth-js sends the request
  // under the anonymous key, and the row policy answers it with an empty 200 whose Content-Range
  // says 0 rows — "no row yet" to the count check below, so 只用云端记录 wiped the device and
  // linked it to an account whose row was never read, and the panel said the records had been
  // swapped in. getSession is what the request would use: a token it can still refresh passes,
  // one it cannot (GoTrue down past the expiry) is "could not ask"
  // ...and says so: with the token run out and no connection the panel read "登录已过期，请重新登录" over a session
  // that was still good, and a learner who obeyed signed out and could not sign in again while offline
  const { live, why } = await supabase.auth.getSession().then(
    ({ data, error }) => ({ live: withUser(data.session ?? null), why: error as { name?: string; message?: string; status?: number } | null }), () => ({ live: null, why: null }));
  if (live?.user.id !== userId) return why?.name === "AuthRetryableFetchError"
    ? { ok: false, error: why.status ? "gateway error" : why.message || "failed to fetch", code: why.status ? /gateway error (\d+)/.exec(why.message || "")?.[1] || String(why.status) : undefined }
    : { ok: false, error: "session missing" };
  const { data, error, count, status } = await supabase
    .from("progress").select("data,updated_at", { count: "exact" }).eq("user_id", userId).maybeSingle();
  // a gateway's HTML page arrives whole in error.message (as on a write, saveProgress): the
  // panel's keyword matching read "offline for maintenance" or "JWT" out of it and told the
  // learner to check the connection or sign in again; named for what it is instead
  // ...with PostgREST's code: a token refused after a signing-key rotation comes back as PGRST301
  // with a message that does not say "JWT" (JWSError …), and without the code the panel told the
  // learner to try again later, when only signing in again helps — as a refused write already says
  // ...and, when PostgREST gave none, the HTTP status: a gateway's 429 or 5xx on the read showed no
  // number while the same answer on the write showed "(429)" (saveProgress)
  if (error) return { ok: false, error: /<[a-z!/]/i.test(error.message) ? "html body" : error.message, code: error.code || (status >= 400 ? String(status) : undefined) };
  // a 200 with an empty body or a bare `null` (a gateway's or a captive portal's, never
  // PostgREST's) parses to no row at all, and "no row yet" let linkThisDevice upload this
  // device's copy over the account's row. PostgREST's own answer carries Content-Range, so
  // the row count is 0 or 1; an answer without one did not come from the table
  if (count !== 0 && count !== 1) return { ok: false, error: "empty body" };
  const row: unknown = data;
  const blob: unknown = typeof row === "object" && row !== null ? (row as { data?: unknown }).data : null;
  const filled = typeof blob === "object" && blob !== null && !Array.isArray(blob) && Object.keys(blob).length > 0;
  const at: unknown = typeof row === "object" && row !== null ? (row as { updated_at?: unknown }).updated_at : undefined;
  return { ok: true, data: filled ? blob as ProgressBlob : null, ver: count === 0 ? null : typeof at === "string" && at ? at : undefined };
}

/** A write refused because the row is no longer the one its merge was built on (saveProgress): read again, merge, retry. */
const CONFLICT = "cloud write failed: row changed";
const conflicted = (e: unknown) => e instanceof Error && e.message === CONFLICT;
// how many read-merge-write rounds one push makes conditionally. The last round writes as the plain upsert did:
// the condition cannot be tried against the live project from the sandbox it was written in, and if its
// updated_at ever failed to match (a format the filter reads differently) every conditional write would be
// refused and sync would stop for everyone; the old unconditional write after a few refusals keeps the worst
// case where it was before (a race lost now and then), not below it
const CAS_TRIES = 4;
const casVer = (round: number, ver: string | null | undefined) => round < CAS_TRIES ? ver : undefined;

// The row is one blob that every device and tab rewrites after a read and a merge: an unconditional upsert
// wrote over a push that landed between this push's read and its write (another device's autoPush, the
// stale mount push of another tab, a device's first link), and that device's practice was gone from the
// account — and stayed gone, as it had nothing new to push (lastPushed). The write is now conditional on
// the row it merged (`ver`, loadProgress): updated_at as read, which the progress_touch trigger renews on
// every update, or no row at all (a plain insert, refused by the primary key once another device inserted).
// A refusal throws CONFLICT and the caller reads, merges and writes again. No ticket or lock across tabs
// is needed: a write from anywhere renews updated_at. ver undefined (the read carried no updated_at) keeps
// the unconditional upsert
export async function saveProgress(userId: string, data: ProgressBlob, ver?: string | null) {
  // a push that outlives the sign-out (the panel's mount push, signOut's own push past its 5 s
  // bound) reached here with no session and went out as the anonymous key, which the row policy
  // rejects: refused here instead, before anything is sent
  if (session?.user.id !== userId) throw new Error("not signed in as this account");
  // the written row comes back (return=representation): PostgREST answers a landed upsert with it, while a
  // gateway's or a captive portal's bodyless 200 parses to no error and no data. Counted as written, that
  // answer set 已同步, the last-sync time and lastPushed over a row that never changed, and autoPush saw
  // nothing left to send until the next change. Only the key is asked back, so the blob does not travel twice
  const table = supabase.from("progress");
  // updated_at is sent as well, so that the version moves even on a project whose trigger is missing (the
  // trigger, where it exists, overrides it with the server's now())
  const { data: rows, error, status } = await (ver === undefined ? table.upsert({ user_id: userId, data }, { onConflict: "user_id" })
    : ver === null ? table.insert({ user_id: userId, data })
    : table.update({ data, updated_at: new Date().toISOString() }).eq("user_id", userId).eq("updated_at", ver)).select("user_id");
  // another device inserted the row after this one read none (unique violation on the primary key)
  if (error && ver === null && (error.code === "23505" || status === 409)) throw new Error(CONFLICT);
  // a gateway's HTML page (a 200 or a 5xx that is no PostgREST JSON) arrives whole in
  // error.message, and the panel's keyword matching read "expired" or "network error" out of
  // it and told the learner to request a new link or check the connection: such a body is
  // named for what it is, as a refused read already is ("cloud read failed")
  // ...and every refused write carries that name: PostgREST's message went to the panel bare, and
  // a gateway's 429 ("API rate limit exceeded") matched the e-mail sending limit's wording there,
  // telling the learner about mail that was never involved; named, it is "server trouble" with
  // the code, after the sign-in and row-policy wordings that still read the message itself
  // (a gateway's refusal carries no PostgREST code: the HTTP status stands in, so the banner says which)
  if (error) throw Object.assign(new Error("cloud write failed: " + (/<[a-z!/]/i.test(error.message) ? "html body" : error.message)), { code: error.code || (status >= 400 ? String(status) : undefined) });
  // ...and an answer that does not hold this account's row did not come from the table: not written, so the
  // push throws as a refused write does, nothing is marked pushed, and the next tick sends it again
  // ...but an empty list from PostgREST to a conditional update is its answer: no row was at the version read
  if (ver && Array.isArray(rows) && rows.length === 0) throw new Error(CONFLICT);
  if (!Array.isArray(rows) || !rows.some(r => (r as { user_id?: unknown })?.user_id === userId)) throw new Error("cloud write failed: no row returned");
}

/** Keys we mirror to the cloud. Everything else stays device-local on purpose. */
export const SYNCED_KEYS = [
  "ketiklab-state", "ketiklab-days", "ketiklab-fav", "ketiklab-chapters",
  "ketiklab-langs", "ketiklab-source", "ketiklab-category", "ketiklab-loop", "ketiklab-input",
  "ketiklab-name", "ketiklab-extra-meanings", "ketiklab-meaning-visibility", "ketiklab-hide-pron",
  "ketiklab-fav-off", "ketiklab-reset-at",
];
// what 云端有更多 looks at: a chapter position is a place, not progress the device lacks
const PROGRESS_KEYS = ["ketiklab-state", "ketiklab-days", "ketiklab-fav"];
/** Unstarred favourites, lang:key → when (ms). The favourites merge as a union, so a star removed
 *  on one device came back from the cloud row on the next merge and 云端有更多 never cleared. A
 *  removal now travels as this tombstone, and per star the newer of its add time (the star's `at`,
 *  0 for a star from before this key) and its removal wins; a re-add clears the tombstone. */
export const FAV_OFF_KEY = "ketiklab-fav-off";
// tombstones are kept for this long and at most this many (the newest): a device that has not
// synced for longer than that brings a star removed elsewhere back, as every device did before
export const FAV_OFF_DAYS = 90, FAV_OFF_MAX = 500;
/** When the account's progress was last erased (重置进度 while signed in), ms (not the reset-password link: that is sessionStorage's RESET_KEY). Counters take the larger
 *  value and lists are unioned, so a reset written on one device came straight back from the cloud row,
 *  and from every other device on its next push. A copy whose epoch is older than the other's holds
 *  progress from before the reset: its counters, 错词本, days and chapter places give way to the newer
 *  copy's (favourites and settings are not progress a reset erases, and merge as ever). Account lineage,
 *  not progress: never in a backup file (App's BACKUP_KEYS), and a device joining an account takes the
 *  account's epoch rather than offering its own (adoptEpoch), or the first sign-in of a device that had
 *  reset another account would erase this one. */
export const EPOCH_KEY = "ketiklab-reset-at";
// keys merged by their own rule, never a plain setting choice (applyMerged, linkThisDevice)
const NOT_SETTINGS = [...PROGRESS_KEYS, "ketiklab-chapters", FAV_OFF_KEY, EPOCH_KEY];
// what a reset leaves of each progress key: written out in full, because the row is spread under
// the merge when it is saved, and a key the merge left out kept the row's old value
const CLEARED: ProgressBlob = { "ketiklab-state": JSON.stringify({ correct: 0, attempts: 0, mistakes: [] }), "ketiklab-days": "{}", "ketiklab-chapters": "{}" };
const resetAt = (v: unknown) => { const n = typeof v === "string" && /^[1-9]\d{0,15}$/.test(v) ? Number(v) : 0; return Number.isSafeInteger(n) ? n : 0; };
/** A copy about to join an account (a device not linked to it) takes the account's reset epoch, or none. */
function adoptEpoch(copy: ProgressBlob, account: ProgressBlob) { if (resetAt(account[EPOCH_KEY])) copy[EPOCH_KEY] = account[EPOCH_KEY]; else delete copy[EPOCH_KEY]; }
/** ...and so does the device's own storage, once it has joined. */
function keepEpoch(account: ProgressBlob) { try { if (resetAt(account[EPOCH_KEY])) localStorage.setItem(EPOCH_KEY, account[EPOCH_KEY] as string); else localStorage.removeItem(EPOCH_KEY); } catch { /* ignore */ } }
/** A device already linked meets a reset made on another device (the account's epoch is newer than its own):
 *  the merge has just dropped this device's progress as from before that reset, so the device takes the reset
 *  too — its progress keys cleared in storage, the account's epoch kept, and App told (RESET_FOLLOWED) to clear
 *  the counts it holds in memory. Without this the device never learned the epoch: every later push dropped its
 *  new practice the same way, for as long as it stayed linked, and 合并到本机 then cleared it here as well. */
export const RESET_FOLLOWED = "ketiklab-reset-followed";
function followReset(account: ProgressBlob): boolean {
  try {
    for (const [k, v] of Object.entries(CLEARED)) localStorage.setItem(k, v as string);
    localStorage.removeItem("ketiklab-position");
    keepEpoch(account);
  } catch { return false; }
  try { window.dispatchEvent(new Event(RESET_FOLLOWED)); } catch { /* ignore */ }
  return true;
}

/** Device-local, deliberately not in SYNCED_KEYS: which account the data on this
 *  device belongs to. Absent means anonymous data that may join the first account
 *  to sign in; a different id means someone else's data, which must not. */
const SYNC_UID_KEY = "ketiklab-sync-uid";
export function linkedUid(): string | null { try { return localStorage.getItem(SYNC_UID_KEY); } catch { return null; } }
// The link is a uid of the project it was made in. The first project is gone (frozen 2026-11-28) and
// the second started empty, so a device linked back then holds the uid of an account that exists
// nowhere: signing in to a new one met "the progress on this device belongs to another account", and
// 只用云端记录 on that card dropped the learner's own progress for an empty row. The first start-up
// against another project forgets the link, once: the progress stays where it is, and the next
// sign-in merges it as on a device that was never linked.
const BACKEND_KEY = "ketiklab-backend";
try {
  const ref = new URL(SUPABASE_URL).hostname.split(".")[0];
  if (localStorage.getItem(BACKEND_KEY) !== ref) { localStorage.removeItem(SYNC_UID_KEY); localStorage.setItem(BACKEND_KEY, ref); }
} catch { /* ignore */ }

/** Progress from another device may predate the topic-word key namespace, so the
 *  one-time key migration in App.tsx has to run again after it is written here. */
function forgetKeyMigration() { try { localStorage.removeItem("ketiklab-keys"); } catch { /* ignore */ } }
export function linkDevice(uid: string) { try { localStorage.setItem(SYNC_UID_KEY, uid); } catch { /* ignore */ } }

// Progress pushed before the topic-word key namespace (474a115) keeps its old keys in the
// cloud: this device's migration rewrites only its own storage, and a merge compares keys
// as strings, so "id:achieve" in the cloud and "id:trio:achieve" here were two entries for
// good — the account page offered 合并到本机 after every reload, and the stale twin took a
// slot of the 30-entry 错词本 cap. App registers the decision its migration makes, and
// every cloud copy read here passes through it before it is compared or merged.
let normalizer: ((b: ProgressBlob) => Promise<ProgressBlob>) | null = null;
// App registers the normaliser once the words and the manifest have loaded; a push that comes
// first (the tab hidden within a second of opening, the account page opened at once) waits
// for it, bounded, rather than writing the old shape back beside the new one
let normalizerReady: () => void = () => {};
const normalizerWait = new Promise<void>(resolve => { normalizerReady = resolve; });
export function setProgressNormalizer(f: ((b: ProgressBlob) => Promise<ProgressBlob>) | null) { normalizer = f; if (f) normalizerReady(); }
// one bounded wait per page, not per call: a push and a link each normalise two copies, and
// with no normaliser ever coming (the words failed to load) they waited 8 s twice
let bounded: Promise<void> | null = null;
async function renamed(b: ProgressBlob, wait = true): Promise<ProgressBlob> {
  // a sign-out's push has a 5 s bound of its own, shorter than this 8 s wait: signing out before
  // the words had loaded timed the push out and the last minute's progress was never written
  if (!normalizer && !wait) return b;
  if (!normalizer) await (bounded ??= Promise.race([normalizerWait, new Promise<void>(r => setTimeout(r, 8000))]));
  if (!normalizer) return b;
  try { return await normalizer(b); } catch { return b; }
}
// 开始复习 retires a 错词本 key no dictionary resolves (App.tsx writes it here, device-local and
// never synced): the cloud copy still held the key, every push wrote it back, 云端有更多 never
// cleared and 合并到本机 brought the key home again. Both copies lose the retired keys after the
// rename above (the cloud may hold the old shape of the key) and before they are compared or
// merged, so the cloud row drops the key; a new miss of the word lifts it (App) and merges it in.
const RETIRED_KEY = "ketiklab-retired";
function dropRetired(b: ProgressBlob): ProgressBlob {
  let retired: string[];
  try { retired = strings(JSON.parse(localStorage.getItem(RETIRED_KEY) || "[]")); } catch { return b; }
  if (!retired.length || typeof b["ketiklab-state"] !== "string") return b;
  const s = record(b["ketiklab-state"]), m = strings(s.mistakes);
  return m.some(k => retired.includes(k)) ? { ...b, "ketiklab-state": JSON.stringify({ ...s, mistakes: m.filter(k => !retired.includes(k)) }) } : b;
}
async function normalized(b: ProgressBlob, wait = true): Promise<ProgressBlob> { return dropRetired(await renamed(b, wait)); }

export function collectLocal(): ProgressBlob {
  const out: ProgressBlob = {};
  for (const k of SYNCED_KEYS) {
    try { const v = localStorage.getItem(k); if (v !== null) out[k] = v; } catch { /* ignore */ }
  }
  return out;
}

// the language choice is read as an object (readLangs in App.tsx): a cloud row or a backup
// holding "null" or "[]" under ketiklab-langs brought the first-visit dialog back over a device
// that had chosen, so a value that is not an object is left out and the device's own stays
// ...and a device-only setting a backup carries (BACKUP_KEYS in App.tsx) lands only as a value the
// app itself writes there: its default is the key's absence, so anything else is no choice at all
const SETTING_VALUES = new Map<string, readonly string[]>([
  ["ketiklab-font-scale", ["s", "l"]],
  ["ketiklab-autospeak", ["0"]],
  ["ketiklab-goal", ["10", "40"]],
  ["ketiklab-speech-rate", ["0.6", "1"]],
  // (the sound profile is always written, 柔和 included)
  ["ketiklab-sound-profile", ["soft", "crisp", "typewriter", "cues", "off"]],
]);
export function storable(k: string, v: string): boolean {
  const allowed = SETTING_VALUES.get(k);
  if (allowed) return allowed.includes(v);
  // the tombstones are an object of lang:key → time; anything else would be read as none by the merge,
  // and is no value of ours to write (a hand-edited backup, a row written by hand)
  if (k === FAV_OFF_KEY) { try { const o = JSON.parse(v); return !!o && typeof o === "object" && !Array.isArray(o) && Object.values(o).every(t => typeof t === "number"); } catch { return false; } }
  if (k === EPOCH_KEY) return resetAt(v) > 0;
  if (k !== "ketiklab-langs") return true;
  try { const o = JSON.parse(v); return !!o && typeof o === "object" && !Array.isArray(o) && isLang(o.ui) && isLang(o.learn); } catch { return false; }
}

export function applyLocal(blob: ProgressBlob) {
  // progress from another device may predate the topic-word key namespace, so the
  // one-time key migration in App.tsx has to run again over whatever lands here
  forgetKeyMigration();
  for (const [k, v] of Object.entries(blob || {})) {
    if (!SYNCED_KEYS.includes(k) || typeof v !== "string" || !storable(k, v)) continue;
    try { localStorage.setItem(k, v); } catch { /* ignore */ }
  }
}

/** A merged copy written over what the device holds now: a word typed meanwhile is kept (the
 *  merge is redone), and so is a chapter moved meanwhile — a position is the device's own, so
 *  the copy read before the round trip must not put it back. */
export function applyMerged(merged: ProgressBlob, before: ProgressBlob = merged, ownSettings: boolean | "changed" = false) {
  const now = collectLocal();
  const out = mergeProgress(now, merged);
  const ch = mergeProgress(merged, now)["ketiklab-chapters"];
  if (typeof ch === "string") out["ketiklab-chapters"] = ch;
  // 合并到本机 keeps the settings this device holds now: `merged` carries the copy pushed at the
  // start of the round trip, and a setting changed meanwhile (hide pronunciation, the loop
  // count) was put back to the snapshot. The first link still takes the account's settings.
  // "changed": the account's settings still, except one the learner changed while a deferred first
  // link waited for the next visit to the panel (minutes of practice, a language switched meanwhile)
  if (ownSettings) for (const k of SYNCED_KEYS) {
    if (NOT_SETTINGS.includes(k)) continue;
    if (typeof now[k] === "string" && (ownSettings === true || now[k] !== before[k])) out[k] = now[k];
  }
  // `merged` already holds this device's 错词本, cut to the cap together with the other device's:
  // re-merging the whole list put the words the cap had cut back on top and evicted the other
  // device's again, so 云端有更多 never cleared. Only what was missed since the read goes on top.
  // A miss moves its word to the front, so that is everything up to the snapshot's newest word
  // (a word re-missed meanwhile included) plus every word the snapshot lacks: a word missed and
  // then overtaken by a re-miss of that newest word sits behind it, and taking only the words
  // ahead of it lost such a word from both copies.
  // ...unless the copy being applied comes from a reset this device has not seen: what it holds was
  // practised before that reset, and putting its words on top would bring them back
  const was = strings(record(before["ketiklab-state"]).mistakes), cur = resetAt(merged[EPOCH_KEY]) > resetAt(now[EPOCH_KEY]) ? [] : strings(record(now["ketiklab-state"]).mistakes);
  const at = was.length ? cur.indexOf(was[0]) : cur.length;
  const fresh = cur.filter((k, i) => (at >= 0 && i <= at) || !was.includes(k));
  if (typeof out["ketiklab-state"] === "string") {
    const rest = strings(record(merged["ketiklab-state"]).mistakes).filter(k => !fresh.includes(k));
    out["ketiklab-state"] = JSON.stringify({ ...record(out["ketiklab-state"]), mistakes: [...fresh, ...rest].slice(0, 30) });
  }
  applyLocal(out);
}

export function replaceLocal(blob: ProgressBlob) {
  for (const k of SYNCED_KEYS) { try { localStorage.removeItem(k); } catch { /* ignore */ } }
  applyLocal(blob);
}

// ---- merging two copies ----
// Counters take the larger value and lists are unioned, so a merge never loses a
// word anyone typed; only the settings keys are a plain choice, and there `over`
// wins. mergeProgress(x, x) is x in canonical form, which the comparisons rely on.
function parsed(v: unknown): unknown { if (typeof v !== "string") return null; try { return JSON.parse(v); } catch { return null; } }
function record(v: unknown): Record<string, unknown> { const p = parsed(v); return p && typeof p === "object" && !Array.isArray(p) ? p as Record<string, unknown> : {}; }
function list(v: unknown): unknown[] { const p = parsed(v); return Array.isArray(p) ? p : []; }
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v : []).filter((s): s is string => typeof s === "string");
// the device drops a 错词本 key with a prefix that is no language of ours, and a star whose lang is
// none (App's validMistakeKey and cleanFavorites: a hand-edited backup); the merge used to carry
// both into the cloud row and keep them there, so canonical(cloud) always held progress the
// device "lacked" and 云端有更多 never cleared, 合并到本机 or not. The same rule is applied here.
function isLang(x: unknown): x is "zh" | "id" | "en" { return x === "zh" || x === "id" || x === "en"; }
// ...and never longer than a key can be (lang:trio:headword, under 80 chars in every list): a
// hand-made row carrying a 300 000-char key passed the prefix test, and the device's write of
// the merged list exceeded the storage quota, which applyLocal swallows — "merged", then
// 云端有更多 on every load, for good. The bounds below (KEY_CHARS, DAY_KEY, DAYS_MAX, FAV_BYTES)
// are the device's too (validMistakeKey, cleanDayCounts and cleanFavorites in App.tsx), so the
// two sides keep agreeing on what the row holds.
export const KEY_CHARS = 200, DAYS_MAX = 4000, FAV_BYTES = 1_000_000, LISTS_MAX = 500, SETTING_CHARS = 2000;
/** A profile name: the account field takes 24 characters, and a longer one read from a row is cut there. */
export const NAME_CHARS = 24;
export const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const validKey = (k: string) => k !== "" && k.length <= KEY_CHARS && (k.indexOf(":") < 0 || isLang(k.slice(0, k.indexOf(":"))));
const mistakes = (v: unknown): string[] => strings(v).filter(validKey);
/** The two lists in turns, each turn taking its side's next key not placed yet: a key the
 *  other side already placed is skipped rather than re-emitted at this side's rank, so
 *  merging a device into a cloud copy that already holds the merge gives that copy back. */
function turns(a: string[], b: string[]): string[] {
  const out: string[] = [], seen = new Set<string>();
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    while (i < a.length && seen.has(a[i])) i++;
    if (i < a.length) { seen.add(a[i]); out.push(a[i++]); }
    while (j < b.length && seen.has(b[j])) j++;
    if (j < b.length) { seen.add(b[j]); out.push(b[j++]); }
  }
  return out;
}

/** The longest prefix of `rows` whose JSON stays within `max` chars: the side on top comes first
 *  in the merge, so what is cut is the other side's oldest stars, never this device's own. */
export function withinBytes<T>(rows: T[], max: number, size: (r: T) => number = r => JSON.stringify(r).length): T[] {
  let used = 1; // "[" — then each row plus its "," or the closing "]"
  for (let i = 0; i < rows.length; i++) { used += size(rows[i]) + 1; if (used > max) return rows.slice(0, i); }
  return rows;
}
/** A star as the device stores it (cleanFavorites fills sub, meaning and voice before the list is written
 *  back): both sides measure FAV_BYTES on this shape, or 500 cloud stars at 997 k chars passed the merge,
 *  grew to 1 016 k on the device, and the next push cut 9 of them in silence. */
const VOICE = { zh: "zh-CN", id: "id-ID", en: "en-US" } as const;
export function storedStar<T extends { lang: "zh" | "id" | "en"; sub?: string; meaning?: string; voice?: string }>(p: T): T & { sub: string; meaning: string; voice: string } {
  return { ...p, sub: p.sub ?? "", meaning: p.meaning ?? "", voice: p.voice || VOICE[p.lang] };
}
export const starBytes = (f: unknown) => JSON.stringify(storedStar(f as { lang: "zh" | "id" | "en" })).length;
/** What makes a favourite the same star on every device: its language and key, not its gloss text. */
const favId = (f: unknown) => `${(f as { lang?: unknown })?.lang}:${(f as { key?: unknown })?.key}`;

// a star as the merge keeps it (the comments read from the favourites branch of mergeProgress below):
const favText = (v: unknown) => v === undefined || typeof v === "string" && v.length <= 2000;
// ...and its key as bounded as a 错词本 key, its glosses keyed by our three languages alone
// (so three at most), and the list as a whole under FAV_BYTES: 500 stars each within its
// field bounds still made a 7 MB value, over the quota the same way
const favStar = (f: unknown): f is { lang: string; key: string } => !!f && typeof f === "object" && isLang((f as { lang?: unknown }).lang) && typeof (f as { key?: unknown }).key === "string" && (f as { key: string }).key.length <= KEY_CHARS && typeof (f as { text?: unknown }).text === "string" && (f as { text: string }).text.trim() !== "" && (f as { text: string }).text.length <= 200 && ["dict", "dictId", "sub", "meaning", "example", "def", "voice"].every(k => favText((f as Record<string, unknown>)[k])) && (() => { const g = (f as { glosses?: unknown }).glosses; return g === undefined || !!g && typeof g === "object" && Object.entries(g).every(([l, v]) => isLang(l) && typeof v === "string" && v.length <= 2000); })();
/** A favourite's add time (ms): 0 for a star from before add times were kept, which any tombstone beats. */
export const starredAt = (f: unknown) => { const t = (f as { at?: unknown } | null)?.at; return typeof t === "number" && Number.isFinite(t) && t > 0 ? t : 0; };
/** A tombstone's lang:key, bounded as a star's own key is (favId of a star that passes the merge). */
const offId = (id: string) => id.length <= KEY_CHARS + 3 && isLang(id.slice(0, id.indexOf(":")));
/** The tombstones of one copy, as the merge keeps them: valid ids, real times, none older than
 *  FAV_OFF_DAYS (nor more than a week ahead: a hand-made far-future time would block a re-add for good). */
export function favOffs(v: unknown, now = Date.now()): Map<string, number> {
  const m = new Map<string, number>();
  for (const [id, t] of Object.entries(record(v))) if (offId(id) && typeof t === "number" && Number.isFinite(t) && t >= now - FAV_OFF_DAYS * 864e5 && t <= now + 7 * 864e5) m.set(id, t);
  return m;
}
/** The newest FAV_OFF_MAX tombstones, keyed in order so that the same set always prints the same. */
export function favOffText(m: Map<string, number>): string {
  const kept = [...m].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)).slice(0, FAV_OFF_MAX);
  return JSON.stringify(Object.fromEntries(kept.sort((p, q) => (p[0] < q[0] ? -1 : 1))));
}

function writeOffs(m: Map<string, number>) { try { localStorage.setItem(FAV_OFF_KEY, favOffText(m)); } catch { /* ignore */ } }
/** A star added here now (lang:key): its add time, later than this device's own tombstone of it, which goes. */
export function noteStarred(id: string): number {
  let off: Map<string, number>;
  try { off = favOffs(localStorage.getItem(FAV_OFF_KEY)); } catch { return Date.now(); }
  const t = Math.max(Date.now(), (off.get(id) ?? 0) + 1);
  if (off.delete(id)) writeOffs(off);
  return t;
}
/** Stars removed here now: a tombstone each, later than the star's own add time, so the removal
 *  reaches the account and the other devices instead of coming back from the cloud row. */
export function noteUnstarred(stars: { lang: string; key: string; at?: number }[]) {
  if (!stars.length) return;
  let off: Map<string, number>;
  try { off = favOffs(localStorage.getItem(FAV_OFF_KEY)); } catch { return; }
  const now = Date.now();
  for (const f of stars) { const id = favId(f); off.set(id, Math.max(now, starredAt(f) + 1, off.get(id) ?? 0)); }
  writeOffs(off);
}
/** The tombstones of one copy after the key migration (App.tsx) moved the keys `moves` names
 *  (old lang:key → new): each moved one is tombstoned under its new key as well, at the later of
 *  the two times. The star moved, so a tombstone left only under the old key suppressed nothing and
 *  the removed star came back from another device under the new key. The old id stays too: a device
 *  of an older build still holds the star under that key, and only that tombstone removes it there
 *  (it ages out with the rest). The stored text unchanged when nothing moved, undefined for no value. */
export function renameFavOffs(v: unknown, moves: Map<string, string>, now = Date.now()): string | undefined {
  if (typeof v !== "string") return undefined;
  const off = favOffs(v, now);
  let changed = false;
  for (const [id, t] of [...off]) { const to = moves.get(id); if (to && to !== id && (off.get(to) ?? 0) < t) { off.set(to, t); changed = true; } }
  return changed ? favOffText(off) : v;
}
/** The stars of one copy after the same moves; `to` is the keys the moves end on. A learner who starred two
 *  spellings of a word and un-starred one of them has, once the two are one key, a star and a tombstone that is
 *  often the later of the two: the next merge took the star they kept for a removed one, on every device. It is
 *  dated just after the tombstone. Under any other key a star and a tombstone mean what they say. */
export function keepMovedStars<T>(favs: T[], offs: unknown, to: Iterable<string>, now = Date.now()): T[] {
  const off = favOffs(typeof offs === "string" ? offs : undefined, now), ends = new Set(to);
  return favs.map((f) => { const id = favId(f), t = off.get(id); return t !== undefined && ends.has(id) && t >= starredAt(f) ? { ...f, at: t + 1 } : f; });
}

export function mergeProgress(base: ProgressBlob, over: ProgressBlob): ProgressBlob {
  const out: ProgressBlob = {};
  // a copy from before the newer copy's reset brings none of its progress; the newer copy's progress
  // is written out in full (CLEARED where it holds none). Copies with the same epoch, or none (every
  // row of an older build), merge as before.
  const ea = resetAt(base[EPOCH_KEY]), eb = resetAt(over[EPOCH_KEY]);
  if (ea !== eb) {
    const cleared = (b: ProgressBlob) => ({ ...b, ...CLEARED }), filled = (b: ProgressBlob) => ({ ...CLEARED, ...b });
    [base, over] = ea > eb ? [filled(base), cleared(over)] : [cleared(base), filled(over)];
  }
  let offOut: string | undefined; // the tombstones, settled together with the favourites
  for (const k of SYNCED_KEYS) {
    const a = base[k], b = over[k];
    if (k === FAV_OFF_KEY) { if (offOut !== undefined) out[k] = offOut; continue; }
    if (k === EPOCH_KEY) { if (ea || eb) out[k] = String(Math.max(ea, eb)); continue; }
    if (k === "ketiklab-fav" && (typeof base[FAV_OFF_KEY] === "string" || typeof over[FAV_OFF_KEY] === "string")) {
      // per star the newer of its add time (the latest either copy holds) and its removal wins; a star
      // re-added after its removal takes the tombstone with it. Neither copy holding tombstones (a row
      // of an older build, a device that never unstarred) takes the branch below untouched.
      const now = Date.now(), off = favOffs(base[FAV_OFF_KEY], now);
      for (const [id, t] of favOffs(over[FAV_OFF_KEY], now)) off.set(id, Math.max(off.get(id) ?? 0, t));
      const rows = new Map<string, unknown>(), at = new Map<string, number>();
      const ids = (v: unknown) => list(v).filter(favStar).map(f => { const id = favId(f); if (!rows.has(id)) rows.set(id, f); at.set(id, Math.max(at.get(id) ?? 0, starredAt(f))); return id; });
      const x = ids(b), y = ids(a);
      for (const [id, t] of off) if ((at.get(id) ?? 0) > t) off.delete(id);
      // the newest add time goes with the body kept, so the next merge still knows the re-add
      const body = (id: string) => { const f = rows.get(id) as Record<string, unknown>, t = at.get(id) ?? 0; return t > starredAt(f) ? { ...f, at: t } : f; };
      if (typeof a === "string" || typeof b === "string") out[k] = JSON.stringify(withinBytes(turns(x, y).filter(id => !off.has(id)).slice(0, 500).map(body), FAV_BYTES, starBytes));
      offOut = favOffText(off);
      continue;
    }
    if (typeof a !== "string" && typeof b !== "string") continue;
    if (k === "ketiklab-state") {
      const x = record(a), y = record(b);
      out[k] = JSON.stringify({
        correct: Math.max(count(x.correct), count(y.correct)),
        attempts: Math.max(count(x.attempts), count(y.attempts)),
        // each side is newest first; taking them in turns keeps the newest of both devices,
        // where appending one list to the other let 30 stale keys evict the other device's
        mistakes: turns(mistakes(y.mistakes), mistakes(x.mistakes)).slice(0, 30),
      });
    } else if (k === "ketiklab-days") {
      // a day is a YYYY-MM-DD key (todayStr in App.tsx), and the newest DAYS_MAX of them: a row
      // holding 200 000 made-up keys was within every field bound and over the storage quota
      const x = record(a), y = record(b), m: Record<string, number> = {};
      for (const d of Object.keys({ ...x, ...y }).filter(d => DAY_KEY.test(d)).sort().slice(-DAYS_MAX)) m[d] = Math.max(count(x[d]), count(y[d]));
      out[k] = JSON.stringify(m);
    } else if (k === "ketiklab-chapters") {
      // a position in a list, not a tally: per list the side on top wins (this device on every
      // push, so a list restarted from chapter 1 stays there; max() put the old chapter back on
      // every merge), and a list only one side has opened keeps its place
      // ...for at most LISTS_MAX lists named within KEY_CHARS, the side on top's own lists first
      // (a few dozen exist): 150 000 made-up lists were a 6.8 MB value, over the storage quota
      // like the favourites above
      const x = record(a), y = record(b), m: Record<string, number> = {};
      const named = (r: Record<string, unknown>) => Object.keys(r).filter(d => d.length <= KEY_CHARS).sort();
      for (const d of turns(named(y), named(x)).slice(0, LISTS_MAX).sort()) m[d] = count(typeof y[d] === "number" ? y[d] : x[d]);
      out[k] = JSON.stringify(m);
    } else if (k === "ketiklab-fav") {
      // in turns, like the 错词本: appending one list to the other let a device at the 500 cap
      // cut the other device's newest star on every push (the two took turns rewriting the
      // cloud, and neither showed 云端有更多). For a star both hold, the side on top keeps its body.
      const rows = new Map<string, unknown>();
      // an item with no lang or key is no star: the device drops it on read (cleanFavorites), but
      // the merge carried it into the cloud row — as "undefined:undefined" — and every later
      // merge kept it, one of the 500 slots gone for good
      // ...and every body field the device checks (cleanFavorites in App.tsx): a star whose sub, voice or
      // a gloss is not text was dropped on the device and kept here, so 云端有更多 never cleared either
      // ...and never longer than a card can hold: a 6 MB example in a cloud star made applyLocal's
      // write exceed the storage quota, which it swallows, so the device noted "merged" and showed
      // 云端有更多 again on every load, for good
      const ids = (v: unknown) => list(v).filter(favStar).map(f => { const id = favId(f); if (!rows.has(id)) rows.set(id, f); return id; });
      const x = ids(b), y = ids(a);
      out[k] = JSON.stringify(withinBytes(turns(x, y).slice(0, 500).map(id => rows.get(id)), FAV_BYTES, starBytes));
    } else {
      // a setting is a short string (a mode name, a language pair, a 24-char name): one longer
      // than SETTING_CHARS is no setting of ours and is left out rather than written and pushed
      // ...and the name is cut to the field's 24 characters here too, not only when the profiles row is
      // read: a first link into an account whose row carried a 2000-char ketiklab-name and no profile
      // showed, stored and pushed those 2000 characters on
      const setting = (v: unknown): v is string => typeof v === "string" && v.length <= SETTING_CHARS;
      const v = setting(b) ? b : setting(a) ? a : undefined;
      if (v !== undefined) out[k] = k === "ketiklab-name" ? v.slice(0, NAME_CHARS) : v;
    }
  }
  return out;
}

/** The form two copies are compared in: mergeProgress(b, b), with the 错词本 as a set. The same
 *  words in another order are the same progress — compared as lists, two devices that missed
 *  the same words in a different order rewrote the cloud on every push and one of them showed
 *  云端有更多 for good. The order itself is untouched: mergeProgress still keeps it for the cap. */
function canonical(b: ProgressBlob): ProgressBlob {
  const c = mergeProgress(b, b);
  if (typeof c["ketiklab-state"] === "string") {
    const s = record(c["ketiklab-state"]);
    c["ketiklab-state"] = JSON.stringify({ ...s, mistakes: strings(s.mistakes).slice().sort() });
  }
  // the favourites too: the same stars in another order (each device puts its newest first)
  // compared as different progress, and two devices starring in turns rewrote the cloud on
  // every push — no banner and nothing lost, but a write a minute apiece for nothing. Compared
  // by lang:key alone: the same star carrying another gloss text (a meaning corrected between
  // two devices' visits) is the same progress, where comparing the bodies made the two devices
  // put their own copy into the cloud by turns on every push
  if (typeof c["ketiklab-fav"] === "string") c["ketiklab-fav"] = JSON.stringify(list(c["ketiklab-fav"]).map(favId).sort());
  return c;
}
const canon = (b: ProgressBlob) => JSON.stringify(canonical(b));
/** Same progress (lists as sets) and same settings (as strings): nothing to write. */
export function sameBlob(a: ProgressBlob, b: ProgressBlob): boolean { return canon(a) === canon(b); }

/** True when `b` holds no progress (words, days, favourites) that `a` lacks. */
export function coversProgress(a: ProgressBlob, b: ProgressBlob): boolean {
  const m = canonical(mergeProgress(b, a)), n = canonical(a);
  return PROGRESS_KEYS.every(k => m[k] === n[k]);
}

/** The account this device syncs with right now (signed in, and linked to it), or null. A session auth-js
 *  still keeps while offline past the token's expiry counts: the reset then reaches the row on a later push. */
export function syncedAccount(): string | null {
  const uid = session?.user.id ?? storedSession()?.user.id;
  return uid && linkedUid() === uid ? uid : null;
}
/** 重置进度 on a device that syncs: the device has already cleared its progress (and written it to storage);
 *  this marks the reset (EPOCH_KEY, later than any this device has seen) and pushes, so the merge writes the
 *  cleared progress over the row instead of bringing the row's back, and every other device's copy from
 *  before the reset gives way when it next merges. A push that fails leaves the mark here: autoPush sends it. */
export async function resetCloudProgress(userId: string) {
  try { localStorage.setItem(EPOCH_KEY, String(Math.max(Date.now(), resetAt(localStorage.getItem(EPOCH_KEY)) + 1))); } catch { /* ignore */ }
  return pushProgress(userId, undefined, true, pushTicket());
}

let lastPushed = "";
// What this device last put into its linked account, kept across reloads and sign-outs: a sign-out does not
// unlink the device (so the next sign-in of the same account syncs on), and what is practised here after it
// stays on this device alone. On a shared computer the next learner's 只用云端记录 deleted it without a word,
// as nothing remembered whether the device still held progress its account never got. The mark is the
// account and a fingerprint of the progress (PROGRESS_KEYS, canonical) as the device held it at a push that
// landed; device-local, never synced.
const PUSHED_KEY = "ketiklab-pushed";
function fingerprint(b: ProgressBlob): string {
  const c = canonical(b), s = JSON.stringify(PROGRESS_KEYS.map(k => c[k] ?? null));
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36) + "." + s.length;
}
function markPushed(uid: string, raw: ProgressBlob) { try { localStorage.setItem(PUSHED_KEY, JSON.stringify({ uid, p: fingerprint(raw) })); } catch { /* ignore */ } }
/** Whether the device holds progress that never reached the account it is linked to: practice after that
 *  account signed out here, or before any push of a build that kept the mark (counted as not pushed, so the
 *  learner is asked rather than told nothing). False for a device with no progress at all. */
export function unsyncedProgress(): boolean {
  const uid = linkedUid(), local = collectLocal();
  if (!uid || fingerprint(local) === fingerprint({})) return false;
  try { const m = JSON.parse(localStorage.getItem(PUSHED_KEY) || "null"); return !(m && m.uid === uid && m.p === fingerprint(local)); } catch { return true; }
}
/** Read the cloud copy, merge this device into it, write it back if that changed
 *  anything. Reports whether the cloud holds progress this device does not.
 *  Throws when either request fails; nothing is written after a failed read. */
export async function pushProgress(userId: string, own?: ProgressBlob, wait = true, wanted: () => boolean = () => true) {
  // a write refused because the row changed after the read (saveProgress) reads, merges and writes again
  for (let round = 1; ; round++) {
  const r = await loadProgress(userId);
  if (!r.ok) throw Object.assign(new Error("cloud read failed: " + r.error), { code: r.code });
  const cloud = await normalized(r.data ?? {}, wait);
  // this device's copy goes through the same decision, read after the wait above: while its
  // own migration still waits for a dictionary, the old shape would otherwise be pushed
  const raw = own ?? collectLocal();
  const local = { ...await normalized(raw, wait) };
  // a device joining the account (Account's 立即同步 on a device not linked to it yet) takes the account's
  // reset epoch: its own is another account's, or none, and its progress is not "from before" this one's reset
  const joining = linkedUid() !== userId;
  if (joining) adoptEpoch(local, cloud);
  const merged = mergeProgress(cloud, local);
  // written over the row as read, not in its place: the row is one upsert, and a key this build
  // does not know (a setting a newer build added, pushed by the learner's other device) used to
  // be dropped from the account by the next push of a device still running the cached old build
  // a push superseded while its read hung (autoPush gave up on it and pushed again) writes
  // nothing: its row and its copy of the device are both older than what landed since
  if (!wanted()) return { merged, cloudHasMore: false };
  if (!sameBlob(merged, cloud) || !sameBlob(cloud, r.data ?? {})) {
    try { await saveProgress(userId, { ...r.data, ...merged }, casVer(round, r.ver)); }
    catch (e) { if (conflicted(e) && round < CAS_TRIES) continue; throw e; }
  }
  if (joining) keepEpoch(cloud);
  // ...a device already linked takes a reset made elsewhere the same way, once its push has landed
  else if (resetAt(cloud[EPOCH_KEY]) > resetAt(local[EPOCH_KEY]) && followReset(cloud)) {
    const now = collectLocal();
    lastPushed = canon(now);
    markPushed(userId, now);
    return { merged, cloudHasMore: !coversProgress(now, cloud) };
  }
  lastPushed = canon(local);
  markPushed(userId, raw);
  return { merged, cloudHasMore: !coversProgress(local, cloud) };
  }
}

/** Tie this device's data to the account. "merge" keeps everything from both sides
 *  (the cloud's settings win: a device that was never linked has none worth keeping);
 *  "replace" drops what another account left here. Whenever local data changes the
 *  page reloads, the same way importProgress does: App holds its own copy of every
 *  synced key in memory and would otherwise write the old values straight back. */
// A first link whose cloud row arrived after the learner had left the panel used to apply it and
// reload at once: a few seconds into practising, the page came back on the account view with the
// half-typed word and the clock gone. The restore now waits for the next visit to the panel.
let pendingRestore: { uid: string; run: () => void } | null = null;
/** Account calls this on mount: a restore deferred while the learner was practising runs now
 *  (once, with its reload), still for the account that is signed in and linked here. */
export function finishPendingRestore(): boolean {
  const p = pendingRestore; pendingRestore = null;
  if (!p || session?.user.id !== p.uid || linkedUid() !== p.uid) return false;
  p.run(); return true;
}
// profileName null: the profile could not be read, so the name the account's row carries stands in
export async function linkThisDevice(userId: string, how: "merge" | "replace", profileName: string | null = "", shown: () => boolean = () => true, before?: ProgressBlob): Promise<"uploaded" | "same" | "reloading" | "deferred"> {
  // the settings as they stood when the link began: `raw` below is read after the round trip, so a
  // setting changed during a slow read (the loop count, hide pronunciation) looked unchanged to the
  // deferred restore's "changed" rule and was put back to the account's value. The first link's first
  // round trip is the account panel's profile read, before this call: the panel hands in the snapshot
  // it took ahead of that read, or a setting changed during it was put back the same way
  const settingsBefore = before ?? collectLocal();
  // the read-merge-write is redone when the row changed after the read (saveProgress): a push of another device
  // landing meanwhile was overwritten by this whole-row write, and that device, having nothing new, never re-pushed
  for (let round = 1; ; round++) {
  const r = await loadProgress(userId);
  if (!r.ok) throw Object.assign(new Error("cloud read failed: " + r.error), { code: r.code });
  const cloud = await normalized(r.data ?? {});
  profileName ??= typeof cloud["ketiklab-name"] === "string" ? cloud["ketiklab-name"].slice(0, NAME_CHARS) : "";
  // through the same decision as in pushProgress: a device whose own key migration is still
  // fetching a dictionary would otherwise upload the old shape beside the cloud's new one
  // read beside `raw`, not after the normaliser's await: another tab's link landing meanwhile made the two disagree
  const linkedTo = linkedUid();
  const raw = collectLocal();
  const local = { ...await normalized(raw) };
  // only an unlinked device, one linked to another account, or (the race below) one this link's twin just linked comes here: it joins with the account's
  // reset epoch (adoptEpoch), its own being another account's or none
  adoptEpoch(local, cloud);
  // linked to this same account: a second link of the panel, started when the learner came back during the
  // first one's slow read, after the first had linked the device and deferred its restore. That device holds
  // its own progress still (the deferred restore never ran), so it is merged as unlinked: "merged" was
  // reported instead of "restored", and its own un-star tombstones were dropped as another account's
  const wasLinked = linkedTo !== null && linkedTo !== userId;
  // ...and the un-star tombstones are lineage too: the ones a device linked to another account holds are that
  // account's removals, and merged in they deleted this account's own stars (one starred here a month ago and
  // un-starred there yesterday) and travelled on to every one of its devices. The device takes the account's.
  if (wasLinked) delete local[FAV_OFF_KEY];
  // Account only links a device that is unlinked or linked to a different account, so
  // wasLinked means the name stored here is another person's: the account's own name
  // (even none) replaces it, or a nameless account was named after the previous user
  // on every one of its devices
  if (wasLinked) local["ketiklab-name"] = profileName;
  // written to storage too, on the paths that do not reload (Account reads the name there) — but only
  // once the account's row holds it: written before the upsert, a merge that then failed left the
  // other account's name on a device still linked to this one, and the next sign-in here pushed it
  const nameHome = () => { if (wasLinked) try {
    localStorage.setItem("ketiklab-name", profileName ?? "");
    if (typeof cloud[FAV_OFF_KEY] === "string") localStorage.setItem(FAV_OFF_KEY, cloud[FAV_OFF_KEY] as string); else localStorage.removeItem(FAV_OFF_KEY);
  } catch { /* ignore */ } };
  // a reload is only worth it when the marker stuck: with storage refused, the next
  // visit would link and reload all over again
  if (how === "replace") {
    // an account that has no row yet has no copy to put here: the other account's progress, its
    // places and its name go, but the device's own settings (the languages, the loop count, the
    // input mode…) stay — replaceLocal({}) used to blank them all and the first-visit dialog met
    // the learner again after the reload
    // ...and a row that holds no such key (an account whose other device never pushed the loop
    // count, or pushed before a setting existed) leaves this device's value where it is for the
    // same reason: replaceLocal(cloud) alone cleared them, and the panel came back in another
    // language with the first-visit dialog
    const own = Object.fromEntries(Object.entries(raw).filter(([k]) => !NOT_SETTINGS.includes(k) && k !== "ketiklab-name"));
    // ...and so does a key whose cloud value cannot be stored (a "null" or "[]" under
    // ketiklab-langs, which rows once held): replaceLocal removed the device's own value before
    // applyLocal left the cloud one out, so the choice was gone and the first-visit dialog met the
    // learner after the reload, where the merge path kept it
    // ...in canonical form (mergeProgress(x, x)): the row went in raw where the merge path clamps
    // its counters, so attempts −1 showed −300 % accuracy and 1e999 chapters sat in storage
    const usable = Object.fromEntries(Object.entries(mergeProgress(cloud, cloud)).filter(([k, v]) => typeof v === "string" && storable(k, v)));
    const next: ProgressBlob = { ...own, ...usable };
    if (profileName) next["ketiklab-name"] = profileName;
    // signed out (another tab) while the row was being read: the device stays as it is
    if (!signedInAs(userId)) return "same";
    // the review ladder (IndexedDB, never synced) is this device's practice of the previous account as much as
    // the keys above: left in place, its due words became the new account's badge, review session, backup and
    // reset. It goes first, so a refusal leaves the device as it was rather than half replaced
    try { await resetAll(); } catch { throw new Error("review store refused"); }
    replaceLocal(next); linkDevice(userId);
    // the place inside each chapter and in a reading is the previous learner's as well (device-local, so replaceLocal
    // leaves it): the new account opened at word 16, and its finish card counted the other one's words and misses
    try { localStorage.removeItem("ketiklab-position"); localStorage.removeItem("ketiklab-reading"); } catch { /* ignore */ }
    if (linkedUid() !== userId) return "same";
    noteAfterReload("switched"); location.reload();
    return "reloading";
  }
  // a sign-out from another tab that lands while the upsert is in flight: the row is written (the
  // session was live when the request left), but the device is not tied to an account nobody is
  // signed in to any more — it stayed linked, and on a shared computer the next learner met the
  // "belongs to another account" card. The next typed sign-in links and merges again, idempotently.
  const retry = (e: unknown) => { if (conflicted(e) && round < CAS_TRIES) return true; throw e; };
  if (!r.data) { try { await saveProgress(userId, local, casVer(round, r.ver)); } catch (e) { if (retry(e)) continue; } markPushed(userId, raw); if (!signedInAs(userId)) return "same"; nameHome(); keepEpoch(cloud); linkDevice(userId); return "uploaded"; }
  // progress merges with this device on top, as every later push does: with the cloud on
  // top its 30 mistakes came first and the words just missed here were cut by the cap.
  // The settings keys stay the account's choice, as before.
  const merged = mergeProgress(local, cloud);
  for (const k of NOT_SETTINGS) { const m = mergeProgress(cloud, local)[k]; if (typeof m === "string") merged[k] = m; }
  // the language pair is this device's own choice (the first-visit dialog writes it only on save): the
  // account's pair replaced the one the learner had just picked here, and the page came back in another language
  const ownLangs = local["ketiklab-langs"];
  if (typeof ownLangs === "string" && storable("ketiklab-langs", ownLangs)) {
    merged["ketiklab-langs"] = ownLangs;
    // ...and the word list goes with it: a phone set to Indonesian a moment ago came back on the account's English list
    if (record(ownLangs).learn !== record(cloud["ketiklab-langs"]).learn) {
      if ("ketiklab-source" in cloud) merged["ketiklab-source"] = typeof local["ketiklab-source"] === "string" ? local["ketiklab-source"] : "trio";
      if (typeof local["ketiklab-category"] === "string") merged["ketiklab-category"] = local["ketiklab-category"]; // the topic it was on
    }
  }
  if (profileName || wasLinked) merged["ketiklab-name"] = profileName;
  try { await saveProgress(userId, { ...r.data, ...merged }, casVer(round, r.ver)); } catch (e) { if (retry(e)) continue; } // keys this build does not know stay in the row (see pushProgress)
  if (!signedInAs(userId)) return "same";
  nameHome(); keepEpoch(cloud); linkDevice(userId);
  if (linkedUid() !== userId || sameBlob(merged, local)) return "same";
  // `local` was read before the upsert: a word typed meanwhile (a second tab, or the
  // normaliser's dictionary fetch taking seconds) is in localStorage but not in `merged`,
  // and writing `merged` alone erased it. The merge is cheap, so it is redone on what the
  // device holds now; merged stays on top, as before, for the settings it carries.
  // `raw` still measures the 错词本 (what `merged` was built from); only the settings compare with the start
  const since: ProgressBlob = { ...raw };
  for (const k of SYNCED_KEYS) if (!NOT_SETTINGS.includes(k)) { if (k in settingsBefore) since[k] = settingsBefore[k]; else delete since[k]; }
  const restore = (own: false | "changed") => { applyMerged(merged, since, own); noteAfterReload(wasLinked ? "merged" : "restored"); location.reload(); };
  if (!shown()) { pendingRestore = { uid: userId, run: () => restore("changed") }; return "deferred"; }
  restore(false);
  return "reloading";
  }
}

// Nothing in App pushes, so the cloud copy is refreshed from here: once a minute
// when something changed, and when the tab goes to the background. Only for a
// device linked to the signed-in account, so a stranger's data is never uploaded.
let pushing = false, signOutPush = false, pushGen = 0;
/** A ticket for one push: true while no later push (the panel's or autoPush's) has started, so a push
 *  whose read came back late neither writes its stale merge nor reports over the newer push.
 *  While a sign-out push is in flight the ticket is its own, shared (see signOut). */
export function pushTicket(): () => boolean { const g = signOutPush ? pushGen : ++pushGen; return () => g === pushGen; }
// the push autoPush started last, under its ticket: a sync the panel started and autoPush superseded (the minute
// tick, the tab hidden) wrote nothing and reported nothing — 同步中… went, no 已同步, no last-sync time, and the
// 云端有更多 offer was lost until the next visit — while autoPush's own push, which did run, tells nobody
let autoRun: { gen: number; done: ReturnType<typeof pushProgress> } | null = null;
/** For a push that found itself superseded: the outcome of the push that took over, when that is autoPush's
 *  (followed through any later autoPush that took over in turn), so the panel reports the sync that did run.
 *  null when the newest push is none of autoPush's (the panel's own, which reports itself). Throws as that push does. */
export async function supersedingOutcome(): Promise<{ merged: ProgressBlob; cloudHasMore: boolean } | null> {
  for (;;) {
    const run = autoRun;
    if (!run || run.gen !== pushGen) return null;
    const r = await run.done;
    if (run.gen === pushGen) return r;
  }
}
async function autoPush() {
  const uid = session?.user.id;
  if (!uid || pushing || signOutPush || linkedUid() !== uid) return;
  const local = collectLocal();
  if (canon(local) === lastPushed) return;
  pushing = true;
  // bounded: one request that never answered (a tab left in the background on a dropped
  // connection) kept `pushing` set for the life of the page, and every later change stayed on
  // the device in silence. A late answer still lands, as a sync's does; only the flag is freed
  // ...and a late answer lands only while no later push has started: the first read coming back
  // after a second push had landed wrote its stale merge over the newer row for a tick
  const wanted = pushTicket();
  let t = 0;
  const wait = new Promise<never>((_, reject) => { t = window.setTimeout(() => reject(new Error("sync timed out")), 15000); });
  const done = pushProgress(uid, local, true, wanted);
  autoRun = { gen: pushGen, done };
  done.catch(() => { /* reported by a superseded panel sync that asks (supersedingOutcome), or retried next tick */ });
  try { await Promise.race([done, wait]); } catch { /* the next tick retries */ } finally { window.clearTimeout(t); pushing = false; }
}
setInterval(autoPush, 60000);
// Another tab re-linked this device (signed out and in as someone else, "use the cloud
// copy only"): this tab still holds the previous account's progress in memory, and its
// next write-back or autoPush would carry it into the new account. It starts over
// from storage instead. (The tab that made the change gets no event of its own.)
const bootLinked = linkedUid();
// ...except the first link of a device that held no account (null -> uid, a password sign-in in another tab): this
// tab's practice is the device's own and goes into that account, and App follows the progress keys another tab
// writes (its storage listener), so nothing of another account is in memory here. The reload came at once all the
// same, mid-word, and the half-typed word and the clock were gone. It waits until the learner leaves this tab
// (hidden); a later link to any other account, or a link made while this tab is not being looked at, reloads at once
let relinkedTo: string | null = null;
try {
  window.addEventListener("storage", (e) => {
    if (e.key !== SYNC_UID_KEY) return;
    const now = linkedUid();
    if (now === bootLinked) { relinkedTo = null; return; }
    if (bootLinked === null && now !== null && (relinkedTo === null || relinkedTo === now) && document.visibilityState === "visible") { relinkedTo = now; return; }
    location.reload();
  });
  // auth-js reads the hash once, at start-up: a sign-in or reset link pasted into a tab that
  // is already on the site is a same-document navigation and would sit unread in the address bar
  window.addEventListener("hashchange", () => {
    if (!/^#(access_token=|error)/.test(location.hash)) return;
    // Back onto the entry of the link already used here: drop the tokens from the URL and keep going back
    if (linkTag(location.hash) && seenLinks().includes(linkTag(location.hash))) { tidyUrl(); history.back(); return; }
    location.reload();
  });
} catch { /* no window: nothing to guard */ }
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "hidden") return;
  // the first link another tab made (above): this tab pushes what it holds as any hidden tab does, then starts over
  // from storage while the learner is away
  if (relinkedTo !== null && linkedUid() === relinkedTo) { void autoPush().finally(() => location.reload()); return; }
  if (relinkedTo !== null) { location.reload(); return; }
  void autoPush();
});
// the link held back above: the account signed in here pushes, under signOut's flag and ticket (autoPush stands
// aside, and a push the panel starts meanwhile shares the ticket), then the link comes back and signs in
if (heldLink) void (async () => {
  const push = (async () => {
    await initialSession;
    const uid = (session as Session | null)?.user.id;
    if (!uid || linkedUid() !== uid) return;
    const wanted = pushTicket();
    signOutPush = true;
    try { await pushProgress(uid, undefined, false, wanted); } finally { signOutPush = false; }
  })().catch(() => { /* not pushed: the practice stays on this device, and 只用云端记录 asks before deleting it */ });
  await Promise.race([push, new Promise(r => setTimeout(r, 5000))]);
  try { history.replaceState(null, "", location.pathname + location.search + heldLink); } catch { /* ignore */ }
  location.reload();
})();
