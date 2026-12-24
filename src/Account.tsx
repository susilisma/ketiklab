import { useEffect, useRef, useState } from "react";
import type { Session } from "./backend";
import {
  supabase, currentSession, withUser, storedSession, signIn, signUp, signOut, resetPassword, updatePassword,
  loadProfile, saveName, pushProgress, linkThisDevice, applyMerged, collectLocal, linkedUid, linkDevice,
  recoveryPending, finishRecovery, noteAfterReload, takeNote, takeUrlError, sessionTyped, finishPendingRestore, signedInAs, pushTicket, supersedingOutcome, type SyncNote,
  resetLinkPending, redeemResetLink, unsyncedProgress, sessionEnded, onSessionEnded, dismissSessionEnded,
} from "./cloud";
import { getStats } from "./srs";

type Lang = "zh" | "id" | "en";
const T = (zh: string, id: string, en: string, l: Lang) => (l === "zh" ? zh : l === "id" ? id : en);

/** The mistyped domains that actually cost people their account. */
const DOMAIN_FIX: Record<string, string> = {
  "gmail.co": "gmail.com", "gmial.com": "gmail.com", "gmai.com": "gmail.com",
  "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmailc.om": "gmail.com",
  "gnail.com": "gmail.com", "gmail.om": "gmail.com",
  "yahoo.co": "yahoo.com", "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com",
  "hotmail.co": "hotmail.com", "hotmial.com": "hotmail.com",
  "outlook.co": "outlook.com", "outlok.com": "outlook.com",
  "icloud.co": "icloud.com", "163.co": "163.com", "126.co": "126.com",
  "qq.co": "qq.com",
};

// `typing`: the address is still being typed, so a domain that is only the start of its fix
// ("gmail.co" on the way to "gmail.com") is no typo yet — the hint used to flash for one keystroke
// on every Gmail / Yahoo / Hotmail address and push the password field down and back. The same
// domain left behind (blur, submit) is suggested as before.
function suggestEmail(raw: string, typing = false): string | null {
  const at = raw.lastIndexOf("@");
  if (at < 0) return null;
  const domain = raw.slice(at + 1).toLowerCase().trim();
  const fixed = DOMAIN_FIX[domain];
  if (!fixed || (typing && fixed.startsWith(domain))) return null;
  return raw.slice(0, at + 1) + fixed;
}

/** The browser's fetch failed: until something says otherwise, the learner's connection is the suspect. */
const netErrorText = (l: Lang) => T("连不上服务器，检查一下网络再试。",
  "Tidak bisa terhubung ke server. Cek koneksimu.",
  "Could not reach the server. Check your connection.", l);
/** The site's own origin answered but the sign-in server did not: the learner's connection works,
 *  so "check your connection" would blame it for a server that is down (the Supabase project was
 *  frozen from 2026-11-28 and every sign-in ended in the network wording). Practice is local first. */
const serverDownText = (l: Lang) => T("登录服务器暂时连不上（你的网络是通的）。练习不受影响，进度照常保存在这台设备上。",
  "Server akun sedang tidak bisa dihubungi (koneksimu baik-baik saja). Latihan tetap jalan dan progres tetap tersimpan di perangkat ini.",
  "The sign-in server cannot be reached right now (your connection is fine). Practice keeps working and your progress stays saved on this device.", l);
/** One bounded request to a tiny file of the app itself. HEAD is never handled by public/sw.js
 *  (it answers GET only), so an offline browser cannot be answered from the worker's cache, and
 *  no-store keeps the HTTP cache out of it. 2.5 s caps the wait for an offline learner. */
async function originAnswers(): Promise<boolean> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 2500);
  try {
    const r = await fetch(new URL("favicon.svg", document.baseURI).href, { method: "HEAD", cache: "no-store", signal: ctl.signal });
    return r.ok;
  } catch { return false; } finally { clearTimeout(t); }
}

/** Whether this account is signed in here, or its session waits in storage for a refresh (offline, or the server slow):
 *  signedInAs alone is false then, and 立即同步 and 退出登录 stayed dead after one press until the panel was left. */
const heldHere = (uid: string) => signedInAs(uid) || storedSession()?.user.id === uid;
/** The account whose row this device has seen holding a name. A blank row there is a name cleared elsewhere, not one still to fill in. */
const nameSeen = {
  get() { try { return localStorage.getItem("ketiklab-name-seen"); } catch { return null; } },
  set(uid: string) { try { localStorage.setItem("ketiklab-name-seen", uid); } catch { /* ignore */ } },
};
/** Supabase speaks English error codes; learners deserve their own language. */
function humanError(e: unknown, l: Lang): string {
  const ae = (e && typeof e === "object" ? e : {}) as { name?: string; status?: number; message?: string; code?: string };
  const raw = typeof e === "string" ? e : ae.message || String(e);
  const m = raw.toLowerCase();
  const serverTrouble = (code?: unknown) => T("服务器出了点问题，请稍后再试。", "Server sedang bermasalah. Coba lagi nanti.", "Something went wrong on the server. Try again later.", l) + (code ? ` (${code})` : "");
  // GoTrue's 500 when its mail server fails ("Error sending confirmation email" / "…recovery email"): the
  // address was fine and the connection worked, so neither "check the address" nor "check your connection"
  if (m.includes("error sending"))
    return T("邮件没能发出，请稍后再试。", "Email tidak terkirim. Coba lagi nanti.", "The email could not be sent. Try again later.", l);
  // auth-js files every 5xx under AuthRetryableFetchError along with a dead connection; a status says the
  // server answered, and the learner used to be told to check a connection that worked
  if (ae.name === "AuthRetryableFetchError" && typeof ae.status === "number" && ae.status >= 500) return serverTrouble(ae.status);
  // A dead connection carries the browser's own wording — Chrome "Failed to fetch",
  // Firefox "NetworkError…", Safari "Load failed" — so the error class is checked
  // first and the text only as a fallback.
  if (ae.name === "AuthRetryableFetchError" || ae.status === 0 || m.includes("failed to fetch") || m.includes("network") || m.includes("load failed") || m.includes("offline"))
    return netErrorText(l);
  // linkThisDevice could not clear the review schedule before 只用云端记录: nothing was replaced
  if (m.includes("review store refused"))
    return T("没有换成云端记录：浏览器拒绝清除这台设备上的复习计划，什么都没有改动。请再试一次。",
             "Data cloud tidak dipakai: browser menolak menghapus jadwal pengulangan di perangkat ini, jadi tidak ada yang diubah. Coba sekali lagi.",
             "The cloud copy was not used: the browser refused to clear this device's review schedule, so nothing was changed. Try once more.", l);
  if (m.includes("sync timed out"))
    return T("同步没有响应，请稍后再试。",
             "Sinkronisasi tidak merespons. Coba lagi nanti.",
             "The sync did not respond. Try again later.", l);
  // a sign-in / sign-up / reset / new-password request that never answered (withinSyncWait):
  // not a sync, so the sync wording would mislead
  if (m.includes("server did not respond"))
    return T("服务器没有响应，请稍后再试。",
             "Server tidak merespons. Coba lagi nanti.",
             "The server did not respond. Try again later.", l);
  // saveProgress refuses a write once the session is gone (another tab signed out while this
  // one was syncing): the wording was the guard's own English, printed on the sign-in form
  if (m.includes("not signed in as this account"))
    return T("这次没有同步：账号已在别处退出登录。记录仍在这台设备上，重新登录后再同步。",
             "Tidak jadi disinkronkan: akun sudah keluar di tempat lain. Datamu masih di perangkat ini — masuk lagi untuk menyinkronkan.",
             "Not synced: the account was signed out elsewhere. Your progress is still on this device — sign in again to sync.", l);
  // a PostgREST write refused because the session's token had run out (PGRST301, a tab left in the
  // background past the refresh), or auth-js finding no session: about the sign-in, not an emailed
  // link — the generic "expired" line below told the learner to request a new link. Read
  // before the "cloud read failed" line: a read refused for the same reason carries that prefix
  if (ae.code === "PGRST301" || m.includes("jwt expired") || m.includes("jwt") && m.includes("invalid") || m.includes("session missing"))
    return T("登录已过期，这次没有同步。请重新登录。", "Sesi masuk sudah kedaluwarsa; tidak jadi disinkronkan. Masuk lagi.", "Your sign-in has expired, so nothing was synced. Sign in again.", l);
  // the row policy's refusal names its own remedy; read before the write line below, which
  // now prefixes every refused write (saveProgress)
  // ...but a read refused with the same code (the table grant missing) changed nothing and has no
  // sign-out remedy: it takes the read line below, as every other refused read does
  if ((ae.code === "42501" || m.includes("row-level security")) && !m.includes("cloud read failed"))
    return T("服务器拒绝了这次写入。退出后重新登录再试。", "Server menolak penulisan ini. Keluar, masuk lagi, lalu coba lagi.", "The server refused this write. Sign out, sign in again and retry.", l);
  // with the code filtered as the read line and the fallback filter theirs: the write's code is the
  // server's string too, and an unfiltered one was printed in the banner as it came
  if (m.includes("cloud write failed")) return serverTrouble(ae.code && /^[A-Za-z0-9_]{2,24}$/.test(String(ae.code)) ? ae.code : undefined);
  // with the code the read carried, as the write line shows it (a gateway's 429, PostgREST's own code)
  if (m.includes("cloud read failed"))
    return T("暂时读不到云端记录，没有改动任何数据，请稍后再试。",
             "Data cloud belum bisa dibaca. Tidak ada yang diubah — coba lagi nanti.",
             "Could not read the cloud copy; nothing was changed. Try again later.", l) + (ae.code && /^[A-Za-z0-9_]{2,24}$/.test(String(ae.code)) ? ` (${ae.code})` : "");
  if (m.includes("email not confirmed"))
    return T("这个邮箱还没确认。去收件箱（含垃圾邮件）点确认链接后再登录。",
             "Email ini belum dikonfirmasi. Cek inbox (dan folder spam), klik tautannya, lalu masuk lagi.",
             "This email is not confirmed yet. Open the link we sent (check spam too), then sign in.", l);
  if (m.includes("invalid login credentials"))
    return T("邮箱或密码不对。也请检查邮箱有没有打错字母。",
             "Email atau kata sandi salah. Cek juga ejaan emailmu.",
             "Wrong email or password. Double-check the spelling of your email too.", l);
  // GoTrue's request throttle (about 30 sign-ins in five minutes from one address — a
  // classroom behind one router) is not the email limit it used to be reported as
  if (ae.code === "over_request_rate_limit" || m.includes("request rate limit"))
    return T("这个网络的尝试次数太多，请等几分钟再试。",
             "Terlalu banyak percobaan dari jaringan ini. Tunggu beberapa menit, lalu coba lagi.",
             "Too many attempts from this network. Wait a few minutes and try again.", l);
  // only the mail limit GoTrue names as such: the gateway's own throttle is JSON too ("API rate limit
  // exceeded", status 429, no code), passes fetchWithGatewayStatus untouched and used to be reported
  // here as the email limit — on a password sign-in, where no mail is involved, telling the learner to
  // wait an hour. It takes the server line with its status, as the same 429 on a progress write does
  if (ae.code === "over_email_send_rate_limit" || m.includes("email rate limit"))
    return T("发信次数达到上限，请等一小时再试。",
             "Batas pengiriman email tercapai. Coba lagi dalam satu jam.",
             "Email sending limit reached. Try again in an hour.", l);
  // until the project has its own SMTP server, Supabase's built-in one delivers only to the addresses
  // of the organisation's members: any other address is refused with this code, on a sign-up that
  // needs a confirmation email and on a password reset. Trying again cannot help, so the line does
  // not ask for it (it used to fall through to "server trouble, try again later")
  if (ae.code === "email_address_not_authorized" || m.includes("email address") && m.includes("not authorized"))
    return T("本站的发信服务还没开通，暂时无法向这个邮箱发邮件。",
             "Layanan email situs ini belum aktif, jadi belum bisa mengirim email ke alamat ini.",
             "This site's email service is not set up yet, so no email can be sent to this address.", l);
  if (m.includes("rate limit")) return serverTrouble(typeof ae.status === "number" ? ae.status : ae.code);
  if (m.includes("already registered") || m.includes("already exists"))
    return T("这个邮箱已经注册过了，直接登录即可。",
             "Email ini sudah terdaftar. Silakan masuk saja.",
             "That email is already registered — just sign in.", l);
  if (m.includes("different from the old"))
    return T("新密码不能和原密码相同。", "Kata sandi baru harus berbeda dari yang lama.", "The new password must differ from the old one.", l);
  const minLen = /password should be at least (\d+) characters/.exec(m)?.[1];
  if (minLen)
    return T(`密码至少 ${minLen} 位。`, `Kata sandi minimal ${minLen} karakter.`, `Password needs at least ${minLen} characters.`, l);
  // the other policy rejections (required character classes, a leaked password): the rule is the
  // server's, so no number is claimed; GoTrue's text used to be printed as it came
  // bcrypt's limit, GoTrue's other validation_failed ("Password cannot be longer than 72 characters"): it was
  // filed under the email wording below, and the learner was told to check an address that was fine
  const maxLen = /password cannot be longer than (\d+) characters/.exec(m)?.[1];
  if (maxLen)
    return T(`密码太长了，最多 ${maxLen} 位。`, `Kata sandi terlalu panjang: maksimal ${maxLen} karakter.`, `That password is too long: at most ${maxLen} characters.`, l);
  if (ae.code === "weak_password" || m.includes("password should") || m.includes("password is known to be weak") || ae.code === "validation_failed" && m.includes("password"))
    return T("密码不符合要求，换一个更长、含字母和数字的密码。", "Kata sandi belum memenuhi syarat. Coba yang lebih panjang, dengan huruf dan angka.", "That password does not meet the requirements. Try a longer one with letters and numbers.", l);
  if (ae.code === "signup_disabled" || m.includes("signups not allowed"))
    return T("目前暂不开放注册。", "Pendaftaran sedang ditutup.", "Sign-ups are closed at the moment.", l);
  if (ae.code === "validation_failed" || ae.code === "email_address_invalid" || m.includes("validate email") || m.includes("email address") && m.includes("invalid"))
    return T("邮箱格式不对，检查一下再试。", "Format email tidak valid. Periksa lagi.", "That email address is not valid. Check it and try again.", l);
  if (m.includes("expired") || m.includes("invalid or has"))
    return T("这个链接已失效或过期，请重新申请一封。",
             "Tautan ini sudah kedaluwarsa. Minta yang baru.",
             "That link has expired. Request a new one.", l);
  // the hash of a dead link carries a code (access_denied, otp_expired above) — never its text
  if (m === "access_denied" || m === "link_error" || m.startsWith("invalid_"))
    return T("这个链接无效，请重新申请一封。", "Tautan ini tidak valid. Minta yang baru.", "That link is not valid. Request a new one.", l);
  // "For security purposes, you can only request this after 60 seconds."
  if (m.includes("for security purposes") || m.includes("only request this after"))
    return T("操作太频繁，请等一分钟再试。", "Terlalu sering. Coba lagi dalam satu menit.", "Too many requests. Try again in a minute.", l);
  // whatever else the server said (a gateway's 503 page, "canceling statement due to statement
  // timeout", an SMTP failure) is not for the learner: one sentence, with the code for a bug report
  return serverTrouble([ae.code, ae.status].find(c => c && /^[A-Za-z0-9_]{2,24}$/.test(String(c))));
}

/** A dead link's hash is untrusted: two outcomes are ever printed, never its text. */
function linkError(code: string, l: Lang): string {
  if (code === "link_failed")
    return T("无法用这个链接登录：链接可能已失效，或网络不通。刷新重试，或重新申请一封。", "Tidak bisa masuk lewat tautan ini: mungkin sudah kedaluwarsa, atau jaringan terputus. Muat ulang untuk mencoba lagi, atau minta yang baru.", "Could not sign in with this link: it may have expired, or the connection failed. Reload to retry, or request a new one.", l);
  return /expired/.test(code)
    ? T("这个链接已失效或过期，请重新申请一封。", "Tautan ini sudah kedaluwarsa. Minta yang baru.", "That link has expired. Request a new one.", l)
    : T("这个链接无效，请重新申请一封。", "Tautan ini tidak valid. Minta yang baru.", "That link is not valid. Request a new one.", l);
}

// A sync request that never returns (a proxy that swallows the connection, a half-open
// socket) used to leave every button of the card disabled with no word: 15 s is the limit,
// and the three sync buttons say what they are doing in the meantime, as 退出登录 does.
// The sign-in form's requests (token, signup, recover, new password) take the same limit:
// stalled, they kept the button on 处理中… for good, and 忘记密码？ swallowed every further
// click in silence. auth-js cannot cancel the request, so a late answer still lands (a late
// token still signs in, as it does after a sync's late answer): only the waiting is bounded.
const SYNC_WAIT_MS = 15000;
const AUTH_TIMED_OUT = "server did not respond";
function withinSyncWait<T>(p: Promise<T>, reason = "sync timed out"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(reason)), SYNC_WAIT_MS);
    p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}
const syncingText = (l: Lang) => T("同步中…", "Menyinkronkan…", "Syncing…", l);

// a reset link opened here whose session was revoked before 保存新密码 (a sign-out of every device from
// another one): GoTrue answers session_not_found, the dead session leaves this device, and this says why
const revokedLinkText = (l: Lang) => T("这条重置链接已失效：账号已在别处退出登录。请重新申请一条重置链接。", "Tautan reset ini tidak berlaku lagi: akun sudah keluar di tempat lain. Minta tautan reset yang baru.", "This reset link is no longer valid: the account was signed out elsewhere. Request a new reset link.", l);
// 退出登录 whose last push did not land (cloud.ts signOut): the device is signed out all the same, and this says
// where the latest practice is, and what would delete it, on the sign-in form that follows
const unpushedOutText = (l: Lang) => T("已在这台设备上退出登录，但最后一次同步没有完成：最近的练习只保存在这台设备上，还没有进入账号。如果有别的账号在这台设备上登录并选择「只用云端记录」，这些练习会被删除；重新登录这个账号就能把它们同步上去。",
  "Sudah keluar dari perangkat ini, tetapi sinkronisasi terakhir tidak selesai: latihan terbaru hanya tersimpan di perangkat ini dan belum masuk ke akun. Jika akun lain masuk di perangkat ini dan memilih \"Pakai data cloud saja\", latihan itu akan terhapus; masuk lagi ke akun ini untuk menyinkronkannya.",
  "Signed out on this device, but the last sync did not finish: your latest practice is saved only on this device and has not reached the account. If another account signs in here and chooses \"Use the cloud copy only\", it will be deleted; sign in to this account again to sync it.", l);
export function Account({ uiLang, name, onName }: {
  uiLang: Lang;
  name: string;
  onName: (n: string) => void;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formName, setFormName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [profName, setProfName] = useState("");
  const [syncedAt, setSyncedAt] = useState("");
  const [typo, setTypo] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState("");
  // the muted line under a reset request's message: the accounts of the first server are gone
  const [oldServerNote, setOldServerNote] = useState(false);
  const [recovering, setRecovering] = useState(recoveryPending);
  const linkRevoked = useRef(false);
  // set by signOut before the session goes when its last push did not land: the session effect clears every line
  // when the uid goes, and this carries the warning across, as linkRevoked does its own line
  const outUnpushed = useRef(false);
  const [newPw, setNewPw] = useState("");
  // a reset link opened in this tab and not used yet (cloud.ts), and its button's request
  const [resetPending, setResetPending] = useState(resetLinkPending);
  const [redeeming, setRedeeming] = useState(false);
  const redeemBusy = useRef(false);
  // the data on this device belongs to a different account than the one signed in
  const [foreign, setForeign] = useState(false);
  // signed in through a link on a device that belongs to no account yet: joining
  // the two is the learner's click, not the link's
  const [linkOnly, setLinkOnly] = useState(false);
  const [cloudNewer, setCloudNewer] = useState(false);
  // 只用云端记录 pressed on a device that still holds what the previous account practised after its last sync,
  // or a review schedule (never synced, so only ever here): the choice waits for a second press that names what goes
  const [confirmReplace, setConfirmReplace] = useState<{ unsynced: boolean; reviews: number } | null>(null);
  const [note, setNote] = useState<SyncNote>("");
  const [urlErr, setUrlErr] = useState("");
  // the server ended this device's session (cloud.ts sessionEnded): said on the sign-in form until a sign-in or 知道了
  const [ended, setEnded] = useState(sessionEnded);
  const lastUid = useRef<string | undefined>(undefined);
  const forgetting = useRef(false);
  // the latest reset request of this panel (forgot): a late answer to an earlier one, or to one a sign-in has passed, says nothing
  const forgetSeq = useRef(0);
  // a first link whose read failed or never answered left the device unlinked, and autoPush never
  // links a device on its own: it is tried again when the connection comes back (or on the next visit)
  const linkFailed = useRef(false);
  // the line shown for the last failed sync, until one lands: by this panel's own retry, or by the press after it
  const syncErr = useRef("");
  const landed = () => { const was = syncErr.current; syncErr.current = ""; setSyncedAt(stamp()); if (was) setErr(e => e === was ? "" : e); };
  const [linkRetry, setLinkRetry] = useState(0);
  // false while the profile could not be read: its name is unknown then, not blank
  const profKnown = useRef(true);
  // whether the name field was typed in since the profile was read: with the profile unreadable
  // the field has nothing to be compared with, so only an edit is worth a save
  const nameEdited = useRef(false);
  // the "last synced" time in the interface language, not the browser's locale
  // the prefix of the name field's failure line: a later save that succeeds clears that line and no other
  const notSaved = T("名字没有保存：", "Nama tidak tersimpan: ", "The name was not saved: ", uiLang);
  const stamp = () => new Date().toLocaleTimeString(uiLang === "zh" ? "zh-CN" : uiLang === "id" ? "id-ID" : "en-US");

  // A fetch failure reads as "check your connection" at first; if the app's own origin answers,
  // the connection is fine and it is the sign-in server that is down, so the line says that instead.
  // A prefix (the "not saved" note) is kept. A real offline case keeps the network wording.
  useEffect(() => {
    const net = netErrorText(uiLang);
    if (!err.endsWith(net)) return;
    let live = true;
    originAnswers().then(ok => {
      if (live && ok) setErr(cur => cur.endsWith(net) ? cur.slice(0, cur.length - net.length) + serverDownText(uiLang) : cur);
    });
    return () => { live = false; };
  }, [err, uiLang]);

  useEffect(() => {
    // a first link that finished while the learner was practising: its restore (and reload) now
    if (finishPendingRestore()) return;
    let alive = true;
    currentSession().then(s => { if (alive) { setSession(s); setReady(true); } });
    const { data } = supabase.auth.onAuthStateChange((e, s) => {
      if (!alive) return;
      // offline with an expired token auth-js reports no session but keeps it (cloud.ts storedSession)
      setSession(withUser(s) ?? (e === "INITIAL_SESSION" ? storedSession() : null));
      if (e === "TOKEN_REFRESHED") again(); // the server answers again
      // a recovery under way is the answer to a dead link shown before it: the line stood beside the new-password form
      if (e === "PASSWORD_RECOVERY") { setRecovering(true); setUrlErr(""); }
      // a recovery another tab began (or this one, closed before the save) and cloud.ts took up for this account
      if (e === "INITIAL_SESSION" && recoveryPending()) setRecovering(true);
      if (e === "SIGNED_OUT") setRecovering(false);
      // the new password was saved, here or in another window of the site (cloud.ts ends the recovery for both)
      if (e === "USER_UPDATED") { setRecovering(false); setNewPw(""); }
      // cloud.ts heard the event first (its listener is older) and drops the reset link on a recovery, on a saved
      // password and on a sign-out
      setResetPending(resetLinkPending());
    });
    const n = takeNote(); if (n) setNote(n);
    const ue = takeUrlError(); if (ue) setUrlErr(ue);
    // ...and a failed sync of a linked device: the line stood over a row written since, when the connection came back
    const again = () => { if (linkFailed.current || syncErr.current) { linkFailed.current = false; setLinkRetry(k => k + 1); } };
    window.addEventListener("online", again);
    setEnded(sessionEnded());
    const offEnded = onSessionEnded(setEnded);
    return () => { alive = false; data.subscription.unsubscribe(); window.removeEventListener("online", again); offEnded(); };
  }, []);

  // Account mounts afresh on every visit to the tab, so this runs often. It only
  // writes to localStorage while linking this device to the account for the first
  // time (and reloads then, see linkThisDevice); afterwards it pushes and reports.
  useEffect(() => {
    const cur = session?.user.id;
    if (lastUid.current !== cur) {
      // the restore / merge / switched note belongs to the session the reload carried it for: a sign-out
      // (uid → none) and an account switch drop it, or the sign-in form kept saying 已从云端恢复你的学习记录
      // under its fields after 退出登录. The mount's own transition (none → uid) keeps it, and so does the
      // "signedout" reload, which never changes the uid — not cleared on SIGNED_OUT, which that reload
      // also fires (cloud.ts finishes the pending sign-out at module load) in a race with this mount
      if (lastUid.current !== undefined) setNote("");
      lastUid.current = cur;
      // a reset request still out (forgot) belongs to the sign-in form: its answer is not to land on the panel a
      // sign-in by any route (this form, the reset card, another window, the stored session arriving late) brings
      forgetSeq.current++;
      // busy too: a sync still running when another tab signed out kept the sign-in form's button on 处理中… and disabled
      // ...except the line that explains this very sign-out: a reset link whose session was revoked
      // (setNewPassword) drops the dead session, and the sign-in form that follows says why
      setProfName(""); setSyncedAt(""); setMsg(""); setErr(linkRevoked.current ? revokedLinkText(uiLang) : outUnpushed.current && !cur ? unpushedOutText(uiLang) : ""); linkRevoked.current = false; outUnpushed.current = false; setForeign(false); setLinkOnly(false); setCloudNewer(false); setConfirmReplace(null); setBusy(false);
      // unknown until the read below answers: a blur during a stalled read used to compare with the reset "" and blank the name
      profKnown.current = false;
    }
    if (!session) return;
    let alive = true;
    (async () => {
      const uid = session.user.id;
      const linked = linkedUid();
      // the settings before the first round trip (see linkThisDevice): a setting changed while the
      // profile read below was in flight was inside the link's own snapshot and so put back by the restore
      const settingsBefore = collectLocal();
      // a session from a link (confirmation, reset — or a link someone else made with
      // their own tokens) may look at this account but does not take this device's
      // data with it until 立即同步 is pressed; a device linked to another account
      // keeps its name too
      const untrusted = (!!linked && linked !== uid) || (!linked && !sessionTyped(uid));
      // under the same 15 s limit as the sync below: a profile read that never answered held the
      // card with no word for good — no first link, no push, no foreign-device card — where the
      // sync's own read ends with a message. Timed out, the name is unknown (not blank), as when
      // the read fails, and the sync goes on to say what the connection is doing
      const prof = await withinSyncWait(loadProfile(uid)).catch((): undefined => undefined);
      profKnown.current = prof !== undefined;
      // the first link of a typed sign-in outlasts the panel: leaving it during the profile
      // round-trip used to abandon the link, and autoPush never links a device on its own,
      // so nothing was backed up for the rest of the session and nothing said so
      const firstLink = !linked && sessionTyped(uid) && !recovering;
      if (!alive && !firstLink) return;
      // a refusal confined to the profile write (a missing grant, a 429 on that one request) is kept
      // until the sync below has shown the connection fine: swallowed, the header kept the device's name,
      // the row stayed blank and nothing said so until the learner edited the field
      let nameErr: unknown = null;
      if (prof) {
        if (alive) setProfName(prof.name || "");
        if (prof.name) nameSeen.set(uid);
        if (prof.name && !untrusted && !nameEdited.current) onName(prof.name);
        // the row held a name before and is blank now: it was cleared on another device, and this one follows instead of putting it back
        else if (!prof.name && nameSeen.get() === uid && !untrusted && !nameEdited.current) onName("");
        // bounded like the profile read above it: a write that never answered held the mount
        // here for good — no 同步中, no sync, no word of it
        // ...and the field's own comparison follows the write: profName kept the row's old "" after the save, so a
        // bare focus and blur re-saved the same name — and, refused, put that "" over the name the row already held
        // ...hung off the write itself, not the capped wait: a save that lands after the 15 s wait used to leave
        // profName "" for good (and the next unedited blur re-saved, and blanked the name when refused)
        else if (!prof.name && name.trim() && !untrusted) {
          const save = saveName(uid, name.trim());
          // ...and a save that lands after the wait withdraws the refusal the wait recorded: the sync
          // landing later (or a superseding push) re-reported 名字没有保存 over a row that held the name
          save.then(() => { nameErr = null; nameSeen.set(uid); if (alive) { setProfName(name.trim()); nameEdited.current = false; setErr(e => e.startsWith(notSaved) ? "" : e); } }).catch(() => { /* the capped await below reports it */ });
          // ...worded as the blur's save is: a profile write that stalls is no sync, and "the sync did not
          // respond" stood next to a fresh 上次同步 from a sync that had responded
          await withinSyncWait(save, AUTH_TIMED_OUT).catch(e => { nameErr = e; /* an outage is reported by the sync below */ });
        }
      }
      try {
        // a device linked to another account, reached by a session from a link: the note
        // about the link comes first, and the merge/replace choice waits for a confirmation.
        // Before the recovery check: a recovery link is a link like any other (anyone can
        // add type=recovery to their own tokens), and it used to skip both guards
        if (linked && linked !== uid) { setForeign(true); setLinkOnly(!sessionTyped(uid)); return; }
        if (!linked && !sessionTyped(uid)) { setLinkOnly(true); return; }
        if (recovering) return;
        // the same 15 s limit as the buttons: a read that never answers used to leave the card
        // without a word, and the first link of a typed sign-in never happened (nothing was backed
        // up for the rest of the session and autoPush could not start)
        if (linked === uid) {
          // the push goes on past the limit and still lands (it did before the limit too): its
          // answer then brings the 云端有更多 offer late rather than not at all, as the error
          // for the wait is already showing — the capped await alone dropped cloudHasMore
          // ...and a late answer that succeeded takes the wait's error down with it: the card kept
          // saying 同步没有响应 after the row had been written, until the next visit
          let late = false;
          // superseded by a later push (立即同步, autoPush): neither its stale write nor its stale report
          const wanted = pushTicket();
          const push = pushProgress(uid, undefined, true, wanted);
          // ...and says what the on-time path says: a profile refusal kept above was dropped with the wait's error
          // ...and when a 立即同步 pressed after the wait's error superseded this push, that press reports the sync
          // (its message, not the error line) and the kept refusal would otherwise be dropped without a word
          push.then(r => { if (!alive) return; if (!wanted()) { if (nameErr !== null) setErr(notSaved + humanError(nameErr, uiLang)); return; } setCloudNewer(r.cloudHasMore); if (late) { setErr(nameErr !== null ? notSaved + humanError(nameErr, uiLang) : ""); landed(); } }).catch(() => { /* the capped await reports it */ });
          try { await withinSyncWait(push); } catch (e3) { late = true; throw e3; }
          if (!alive) return;
          // superseded by autoPush (the minute tick, the tab hidden): its push is the one that ran, and the card
          // reports it — the last-sync time and the 云端有更多 offer were lost until the next visit. Superseded
          // by 立即同步 instead (null), that press reports
          if (!wanted()) {
            const r = await withinSyncWait(supersedingOutcome());
            if (!alive || !r || !signedInAs(uid)) return;
            setCloudNewer(r.cloudHasMore);
          }
        } else {
          if (alive) { setErr(""); setMsg(syncingText(uiLang)); }
          const done = await withinSyncWait(linkThisDevice(uid, "merge", prof?.name || "", () => alive, settingsBefore));
          if (!alive || done === "reloading" || done === "deferred") return;
          setMsg(done === "uploaded"
            ? T("这台设备上的学习记录已上传到你的账号。",
                "Data di perangkat ini sudah diunggah ke akunmu.",
                "This device's progress has been uploaded to your account.", uiLang)
            : T("已同步。", "Sudah disinkronkan.", "Synced.", uiLang));
        }
        landed();
        if (nameErr !== null && alive) setErr(notSaved + humanError(nameErr, uiLang)); // the sync landed, so this was no outage
      } catch (e2: unknown) {
        if (firstLink && linkedUid() !== uid) linkFailed.current = true;
        if (alive) { setMsg(""); setErr(syncErr.current = humanError(e2, uiLang)); }
      }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, recovering, linkRetry]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // a reset request still out (forgot) answers into whatever this brings, not over it
    forgetSeq.current++;
    setErr(""); setMsg(""); setOldServerNote(false); setBusy(true);
    try {
      const addr = email.trim();
      if (mode === "up") {
        // a blank Name falls back to this device's name only while the device belongs to
        // nobody: on a device linked to another account that name is the previous user's
        const res = await withinSyncWait(signUp(addr, password, formName.trim() || (linkedUid() ? "" : name.trim())), AUTH_TIMED_OUT);
        // With confirmation on, signing up an address that already has an account
        // returns a placeholder user with no identities instead of an error, and
        // sends no email.
        if (res.user && res.user.identities && res.user.identities.length === 0) {
          setErr(humanError("already registered", uiLang));
          setMode("in");
          return;
        }
        // the header name belongs to whoever this device is linked to: a sign-up on a device
        // linked to another account keeps that name until the new account is linked here
        if (formName.trim() && !linkedUid()) onName(formName.trim());
        if (!res.session) {
          setSentTo(addr);
          setMsg(T(`确认邮件已发到 ${addr}。点开里面的链接，然后回来登录。地址不对的话现在就改，否则永远收不到。`,
                   `Email konfirmasi dikirim ke ${addr}. Klik tautannya, lalu masuk. Kalau alamatnya salah, perbaiki sekarang — kalau tidak, emailnya tidak akan pernah sampai.`,
                   `A confirmation email went to ${addr}. Open the link, then sign in. If that address is wrong, fix it now — otherwise it will never arrive.`, uiLang));
          setMode("in");
        }
      } else {
        await withinSyncWait(signIn(addr, password), AUTH_TIMED_OUT);
        // the dead-link notice is about the link, not about this account: it stayed on the
        // signed-in card after a password sign-in that followed it. (Not on a uid change: on a
        // shared computer the link's failure is still news to whoever signs in next.)
        setUrlErr("");
        // ...and a note from before this sign-in is not about it either: on a device that stays linked
        // (no restore, no reload) the "signedout" line stood under the signed-in account's name
        setNote("");
      }
      setPassword("");
    } catch (e2: unknown) {
      setErr(humanError(e2, uiLang));
      // With "Confirm email" off (since 2026-12-15) GoTrue refuses an address that already has an
      // account with 422 user_already_exists, where it used to answer with the placeholder above:
      // the form went on saying 注册 under "just sign in". It turns to 登录 as it did then, with
      // the address and the password still in their fields.
      const ae = e2 as { code?: string; message?: string } | null;
      if (mode === "up" && (ae?.code === "user_already_exists" || /already registered/i.test(String(ae?.message ?? "")))) setMode("in");
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    // one request at a time: a double tap sent two and showed "sent" and "rate limited" together
    if (forgetting.current) return;
    forgetting.current = true;
    const mine = ++forgetSeq.current;
    // the dead-link line goes too: a new request is the remedy it names, and it stood under the reply to that request
    setErr(""); setMsg(""); setOldServerNote(false); setUrlErr("");
    try {
      if (!email.trim()) { setErr(T("先填邮箱。", "Isi email dulu.", "Enter your email first.", uiLang)); return; }
      const addr = email.trim();
      // GoTrue answers 200 whether the address has an account or not (it tells nobody which addresses do), and
      // every account of the first project is gone with it: "the reset link went to x" was said for addresses
      // that got nothing. Said as what is known, and, muted under it, what to do when nothing comes
      const sent = () => {
        setErr("");
        setMsg(T(`如果 ${addr} 有 KetikLab 账号，几分钟内会收到重置邮件（也看看垃圾邮件）。只有最新的一封有效。`,
                 `Kalau ${addr} punya akun KetikLab, email reset akan sampai dalam beberapa menit (cek juga folder spam). Hanya email terbaru yang berlaku.`,
                 `If ${addr} has a KetikLab account, a reset email will arrive within a few minutes (check spam too). Only the newest one works.`, uiLang));
        setOldServerNote(true);
      };
      // the link has no busy face of its own: the wait used to show nothing at all
      setMsg(T("正在发送…", "Mengirim…", "Sending…", uiLang));
      const req = resetPassword(addr);
      // GoTrue sends the mail inside this request, so its answer still counts after the wait below has given up on it:
      // a late 200 brings the reply above in place of "may still arrive", and a late refusal (the mail server's, say)
      // takes that promise back. Only while no newer request or sign-in has been made on this panel
      let late = false;
      req.then(() => { if (late && forgetSeq.current === mine) sent(); },
        (e3: unknown) => { if (late && forgetSeq.current === mine) { setMsg(""); setOldServerNote(false); setErr(humanError(e3, uiLang)); } });
      try { await withinSyncWait(req, AUTH_TIMED_OUT); }
      catch (e4: unknown) { if (e4 instanceof Error && e4.message === AUTH_TIMED_OUT) late = true; throw e4; }
      // an answer in time is held to the same rule as a late one: a sign-in pressed meanwhile keeps its own line
      if (forgetSeq.current === mine) sent();
    } catch (e2: unknown) {
      if (forgetSeq.current !== mine) return;
      setMsg("");
      // GoTrue sends the mail inside this request, so one that has not answered within the wait may still send it, or
      // have sent it: "服务器没有响应" sent the learner to ask again at once, into the 60-second limit, or past it to a
      // second mail that voided the first. The wait's own error says to wait for the mail instead
      setErr(e2 instanceof Error && e2.message === AUTH_TIMED_OUT
        ? T("请求没有及时得到回应，但邮件可能仍会寄到。请等几分钟，也看看垃圾邮件；再申请一次的话，只有最新的一封有效。",
            "Permintaan tidak dijawab tepat waktu, tapi emailnya mungkin tetap sampai. Tunggu beberapa menit dan cek juga folder spam; kalau meminta lagi, hanya email terbaru yang berlaku.",
            "The request got no answer in time, but the email may still arrive. Wait a few minutes and check spam too; if you ask again, only the newest email will work.", uiLang)
        : humanError(e2, uiLang));
    }
    finally { forgetting.current = false; }
  }

  // The reset link's button: the press, never the opening of the link, spends its one token (cloud.ts
  // redeemResetLink), and the PASSWORD_RECOVERY it brings opens the new-password form below, as a link of the
  // old kind does
  async function redeemReset() {
    if (redeemBusy.current) return;
    redeemBusy.current = true;
    // the press is the newest thing asked of this panel: a reset request still out keeps its answer to itself
    forgetSeq.current++;
    setErr(""); setMsg(""); setRedeeming(true);
    let late = false;
    // the outcome hangs off the request itself and only the report of no answer off the capped wait, as the
    // name's save does: an answer after the 15 s wait still signs in (or proves the link dead), and takes that
    // report down with it
    const done = redeemResetLink().then(r => {
      if (late) setErr("");
      // used, past its hour, or voided by a newer mail: the dead link's own sentence (cloud.ts dropped the hash).
      // Spent, it takes down a dead link's line from before (an older mail's), as a recovery does. Gone (a sign-out
      // or another window took the link before the press reached GoTrue), nothing is known of it and nothing is said
      if (r !== "gone") setUrlErr(r === "dead" ? "otp_expired" : "");
    }, (e2: unknown) => setErr((e2 as { code?: string } | null)?.code === "reset_link_kept"
      // nothing reached GoTrue (cloud.ts waited for this device's unfinished sign-out): the link is unused, and the
      // mail's link opens it again — a reload may not keep it (cloud.ts resetShield)
      ? T("服务器没有响应，链接还没有用掉。请稍后再点一次，或重新打开邮件里的链接。",
          "Server tidak merespons; tautannya belum terpakai. Tekan lagi nanti, atau buka lagi tautan di email.",
          "The server did not respond; the link is still unused. Press again later, or open the link in the email again.", uiLang)
      : humanError(e2, uiLang))).finally(() => setResetPending(resetLinkPending()));
    try { await withinSyncWait(done, AUTH_TIMED_OUT); }
    catch (e3: unknown) { late = true; setErr(humanError(e3, uiLang)); }
    finally { redeemBusy.current = false; setRedeeming(false); }
  }

  async function setNewPassword(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setMsg(""); setBusy(true);
    try {
      const uid = session?.user.id, save = updatePassword(newPw); let late = false;
      const saved = () => { finishRecovery(); setRecovering(false); setNewPw(""); setErr(""); setMsg(T("密码已更新。", "Kata sandi sudah diperbarui.", "Password updated.", uiLang)); };
      // an answer after the 15 s wait still says so: the form closed under 服务器没有响应 and nothing said the password had changed
      save.then(() => { if (late && uid && heldHere(uid)) saved(); }, () => { /* the capped wait reports it */ });
      await withinSyncWait(save, AUTH_TIMED_OUT).catch((e3: unknown) => { late = true; throw e3; });
      saved();
    } catch (e2: unknown) {
      // the link's session was revoked before the save (a sign-out of every device from elsewhere):
      // GoTrue answers session_not_found and auth-js reports the session missing. The generic line
      // said nothing was synced and left the form up to say it again on every press; the recovery
      // ends, the dead session leaves this device (the sign-in form shows) and the line names the remedy
      const ae = e2 as { name?: string; code?: string; message?: string };
      if (ae?.name === "AuthSessionMissingError" || ae?.code === "session_not_found" || String(ae?.message ?? "").toLowerCase().includes("session missing")) {
        finishRecovery(); setRecovering(false); setNewPw("");
        // the session effect clears every line when the uid goes: the flag carries this one across
        linkRevoked.current = true; setErr(revokedLinkText(uiLang));
        await supabase.auth.signOut({ scope: "local" }).catch(() => { /* the session is already gone */ });
      } else if (ae?.code === "same_password") {
        // the password asked for is the one the account holds: saved a moment ago in another window that showed
        // the same form, or simply the old one. "新密码不能和原密码相同" sent the learner after a third
        // password; the recovery ends as on a save, and the line says the password works
        finishRecovery(); setRecovering(false); setNewPw("");
        setMsg(T("这个密码已经在用了，可以直接用它登录。", "Kata sandi ini sudah berlaku; kamu bisa masuk dengannya.", "That password is already in use; you can sign in with it.", uiLang));
      } else setErr(humanError(e2, uiLang));
    }
    finally { setBusy(false); }
  }

  async function pushNow() {
    if (!session) return;
    const uid = session.user.id;
    setErr(""); setMsg(syncingText(uiLang)); setBusy(true);
    try {
      const linked = linkedUid();
      if (linked && linked !== uid) { setForeign(true); setLinkOnly(!sessionTyped(uid)); setMsg(""); return; }
      // an unlinked device under a session from a link: this press is its first link, and it links as a typed
      // sign-in does (linkThisDevice, merge). Pushed as an ordinary sync, the device's own settings went over the
      // account's (its default list, the business list a mount had written) and the account's progress never came
      // onto the device, the opposite of what the same account got from a typed sign-in on the same device
      if (!linked) {
        const before = collectLocal();
        // profile unreadable: the account's name is whatever its row holds, not "" (as chooseLink)
        const own = profKnown.current ? profName : null;
        const done = await withinSyncWait(linkThisDevice(uid, "merge", own, () => true, before));
        if (done === "reloading" || done === "deferred") return;
        if (!signedInAs(uid)) { setMsg(""); return; }
        const settled = own || collectLocal()["ketiklab-name"];
        onName(typeof settled === "string" ? settled : "");
        if (own === null) setProfName(typeof settled === "string" ? settled : "");
        setLinkOnly(false);
        landed();
        setMsg(done === "uploaded"
          ? T("这台设备上的学习记录已上传到你的账号。",
              "Data di perangkat ini sudah diunggah ke akunmu.",
              "This device's progress has been uploaded to your account.", uiLang)
          : T("已同步。", "Sudah disinkronkan.", "Synced.", uiLang));
        return;
      }
      // the account's own name wins, as it does on a typed sign-in: a session from a
      // link used to rename the account after whoever last used this device (the blob
      // pushed here carries it too, ahead of App's write-back of the name to storage)
      // On a device linked to this account the field is the name (its blur has just saved
      // it); the click that blurred it used to push the stale profile name and snap the
      // field, the header and storage back to it.
      const own = linked === uid ? name.trim() : profName;
      // the profile could not be read: the account's name is unknown, not blank. Pushed as blank, a
      // link session on another learner's unlinked device named the account after them — the device's
      // old name went up in the blob and into the profile row. The row's own name stands instead.
      const unknown = linked !== uid && !profKnown.current;
      const blob = collectLocal();
      if (own) blob["ketiklab-name"] = own; else if (unknown) delete blob["ketiklab-name"];
      // the push goes on past the 15 s wait and still lands (see the mount push above): a late success on a
      // device linked to this account clears the wait's error, or 同步没有响应 stood over a sync that had landed
      let late = false;
      const wanted = pushTicket();
      const push = pushProgress(uid, blob, true, wanted);
      // what a landed push completes, on time or late — the late path used to require a device already linked
      // to this account, so a link-only device whose read answered after the wait had its blob in the account but
      // stayed unlinked, kept the link note and 同步没有响应, and never started autoPush
      const finish = async (merged: Record<string, unknown>, cloudHasMore: boolean) => {
        // signed out in another tab while the read was in flight: the cloud already matched, so the
        // push wrote nothing and ended here — and printed 已同步 under the sign-in form (the effect
        // that re-runs on the sign-out had already cleared the card's messages)
        // ...or superseded by a later push, which wrote and reports instead
        // ...except autoPush's (the minute tick, the tab hidden), which reports to nobody: 同步中… went and nothing
        // said what happened, and the 云端有更多 offer was lost until the next visit. Its outcome is this press's
        if (signedInAs(uid) && !wanted()) {
          const r = await withinSyncWait(supersedingOutcome());
          if (r) ({ merged, cloudHasMore } = r);
          else { setMsg(""); return; }
        }
        if (!signedInAs(uid)) { setMsg(""); return; }
        if (own) { onName(own); setProfName(own); }
        else if (unknown) { const n = typeof merged["ketiklab-name"] === "string" ? merged["ketiklab-name"] : ""; onName(n); setProfName(n); }
        else if (name.trim()) await withinSyncWait(saveName(uid, name.trim()));
        linkDevice(uid); setLinkOnly(false);
        setCloudNewer(cloudHasMore);
        landed();
        setMsg(T("已同步。", "Sudah disinkronkan.", "Synced.", uiLang));
      };
      push.then(r => { if (late && wanted() && signedInAs(uid)) { setErr(""); finish(r.merged, r.cloudHasMore).catch((e4: unknown) => { setMsg(""); setErr(humanError(e4, uiLang)); }); } }).catch(() => { /* the capped await reports it */ });
      const { merged, cloudHasMore } = await withinSyncWait(push).catch((e3: unknown) => { late = true; throw e3; });
      await finish(merged, cloudHasMore);
    } catch (e2: unknown) { setMsg(""); setErr(syncErr.current = humanError(e2, uiLang)); }
    finally { if (heldHere(uid)) setBusy(false); } // signed out meanwhile: the reset above cleared it, and a sign-in typed since may own it now
  }

  // Bring what the cloud has onto this device. Reloads, because App would write its
  // in-memory copy of every synced key straight back over the merged values.
  async function pullNow() {
    if (!session) return;
    setErr(""); setMsg(syncingText(uiLang)); setBusy(true);
    try {
      const before = collectLocal();
      const { merged } = await withinSyncWait(pushProgress(session.user.id, before, true, pushTicket()));
      // same as linkThisDevice: a word typed during the push is on this device but not in
      // `merged`, so the merge is redone over what localStorage holds now before it is applied
      applyMerged(merged, before, true); noteAfterReload("merged"); window.location.reload();
    } catch (e2: unknown) { setMsg(""); setErr(humanError(e2, uiLang)); setBusy(false); }
  }

  async function chooseLink(how: "merge" | "replace", confirmed = false) {
    if (!session) return;
    // the previous account signed out here without unlinking the device, and what was practised since never
    // reached its cloud copy: the replace below deletes it from the only place it is, so it is said first.
    // The same holds for the review schedule, which the replace clears too and which no cloud copy has
    if (how === "replace" && !confirmed) {
      const unsynced = unsyncedProgress();
      const reviews = await getStats().then(s => s.total, () => 0);
      if (unsynced || reviews > 0) { setErr(""); setMsg(""); setConfirmReplace({ unsynced, reviews }); return; }
    }
    setConfirmReplace(null);
    setErr(""); setMsg(syncingText(uiLang)); setBusy(true);
    try {
      // profile unreadable: the account's name is whatever its row holds (linkThisDevice leaves it in storage), not ""
      const own = profKnown.current ? profName : null;
      const done = await withinSyncWait(linkThisDevice(session.user.id, how, own));
      if (done === "reloading") return;
      if (!signedInAs(session.user.id)) { setMsg(""); return; }
      // no reload on this path, so the header would keep the previous user's name
      const settled = own ?? collectLocal()["ketiklab-name"];
      onName(typeof settled === "string" ? settled : "");
      if (own === null) setProfName(typeof settled === "string" ? settled : "");
      setForeign(false);
      setSyncedAt(stamp());
      setMsg(done === "uploaded"
        ? T("这台设备上的学习记录已上传到你的账号。",
            "Data di perangkat ini sudah diunggah ke akunmu.",
            "This device's progress has been uploaded to your account.", uiLang)
        : T("已同步。", "Sudah disinkronkan.", "Synced.", uiLang));
    } catch (e2: unknown) { setMsg(""); setErr(humanError(e2, uiLang)); }
    finally { if (heldHere(session.user.id)) setBusy(false); }
  }

  const noteText = note === "restored"
    ? T("已从云端恢复你的学习记录。", "Data belajarmu dipulihkan dari cloud.", "Your progress was restored from the cloud.", uiLang)
    : note === "merged"
    ? T("已把云端的记录合并到这台设备。", "Data dari cloud sudah digabung ke perangkat ini.", "The cloud's progress was merged into this device.", uiLang)
    : note === "switched"
    ? T("这台设备已换成这个账号的记录。", "Perangkat ini sekarang memakai data akun ini.", "This device now holds this account's progress.", uiLang)
    // a sign-out whose revocation never answered (cloud.ts signOut, 15 s): the session is gone from this
    // device either way, and the panel says so instead of a silent landing on the learn view
    : note === "signedout"
    ? T("已在这台设备上退出登录。服务器没有响应，记录仍在本机。", "Sudah keluar dari perangkat ini. Server tidak merespons; datamu masih di perangkat ini.", "Signed out on this device. The server did not respond; your progress is still here.", uiLang)
    // ...and that reload after a last push that did not land either: the line the sign-in form gives it (unpushedOutText)
    : note === "signedout-unpushed"
    ? unpushedOutText(uiLang)
    : "";

  // the reset link opened in this tab and not used yet, above the panel, signed in or not: one sentence and the
  // button that spends it. Not while the new-password form is up (a recovery this tab started earlier): that
  // form is finished or put off first
  const resetCard = resetPending && !recovering && <div className="acct-card acct-reset">
    <p>{T("你打开了一封重置密码邮件里的链接。点下面的按钮继续，然后设置新密码。",
          "Kamu membuka tautan dari email reset kata sandi. Tekan tombol di bawah untuk lanjut, lalu buat kata sandi baru.",
          "You opened the link from a password-reset email. Press the button below to continue, then set a new password.", uiLang)}</p>
    <button className="acct-btn primary" type="button" onClick={redeemReset} disabled={redeeming || busy}>
      {redeeming ? T("处理中…", "Memproses…", "Working…", uiLang) : T("继续重置密码", "Lanjutkan reset kata sandi", "Continue to reset password", uiLang)}
    </button>
  </div>;

  if (!ready) return <p className="acct-note">{T("加载中…", "Memuat…", "Loading…", uiLang)}</p>;

  if (session) {
    // a device linked to another account: the card is about the signed-in account, so it
    // shows that account's name, and the field cannot rename the device's owner (the edit
    // used to change the header and storage and was then dropped by the merge)
    // The same holds for an unlinked device opened by a link session (linkOnly): its
    // "sync now" pushes the account's profile name, so an edit here would be dropped too
    const untrustedView = foreign || linkOnly;
    const shownName = untrustedView ? profName : name;
    return <div className="acct">
      {resetCard}
      <div className="acct-card">
        <div className="acct-who">
          <span>{(Array.from(shownName.trim())[0] || session.user.email?.[0] || "?").toUpperCase()}</span>
          <div>
            <b>{shownName.trim() || T("学习者", "Pelajar", "Learner", uiLang)}</b>
            <small>{session.user.email}</small>
          </div>
        </div>

        {recovering && <form onSubmit={setNewPassword} style={{ marginBottom: 18 }}>
          {/* the account the new password belongs to, for password managers: the form had one password field and no
              username, so the saved password was stored without its account. Present for autofill and not shown, as
              Chromium's guidance for change-password forms has it; text, not email, so that an address the browser's
              own pattern rejects cannot block the submit from a field nobody can see; keyed, so an account switched
              while the form is up brings its own address */}
          <input type="text" autoComplete="username" defaultValue={session.user.email ?? ""} key={session.user.email ?? ""} style={{ display: "none" }} />
          <label className="acct-field">
            <span>{T("设置新密码", "Kata sandi baru", "New password", uiLang)}</span>
            <input type="password" required minLength={6} autoComplete="new-password" value={newPw}
              onChange={e => setNewPw(e.target.value)}
              placeholder={T("至少 6 位", "Minimal 6 karakter", "At least 6 characters", uiLang)} />
          </label>
          <button className="acct-btn primary" type="submit" disabled={busy}>
            {busy ? T("处理中…", "Memproses…", "Working…", uiLang) : T("保存新密码", "Simpan kata sandi baru", "Save new password", uiLang)}
          </button>
          <button className="acct-link" type="button" onClick={() => { finishRecovery(); setRecovering(false); }}>
            {T("先不改，保留原密码", "Nanti saja, pakai yang lama", "Not now, keep the old one", uiLang)}
          </button>
        </form>}

        <label className="acct-field">
          <span>{T("显示名字", "Nama tampilan", "Display name", uiLang)}</span>
          <input value={shownName} maxLength={24} readOnly={untrustedView} enterKeyHint="done"
            // Enter saves the name as leaving the field does: the heading already showed it, and closing the page then lost it
            // (not the Enter that commits a name in an input method: Safari sends it after the composition, with code 229)
            onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) e.currentTarget.blur(); }}
            onChange={e => { if (!untrustedView) { nameEdited.current = true; onName(e.target.value); } }}
            // with the profile unreadable (offline) profName is "", not the account's name: a bare focus and blur used to
            // try a save against it, fail, and put that "" over the name the device held — the header said 学习者 and the
            // next push carried the blank name to the cloud. Then only an edit is saved, and a failure keeps the edit
            onBlur={() => { if (session && !untrustedView && linkedUid() === session.user.id && (profKnown.current ? name.trim() !== profName : nameEdited.current)) { const next = name.trim(); const save = saveName(session.user.id, next);
              // the success hangs off the write itself, the report off the capped wait (as the mount's save does): chained on the
              // wait, a write that landed after 15 s had already been reported 没有保存 and reverted, the row held the new name
              // all the same, and the next visit put it back on the card without a word — the flip e601eae set out to prevent
              save.then(() => { nameEdited.current = false; if (next) nameSeen.set(session.user.id); setProfName(next); onName(next); setErr(e => e.startsWith(notSaved) ? "" : e); }).catch(() => { /* reported by the capped wait below */ });
              withinSyncWait(save, AUTH_TIMED_OUT)
              // not saved: the field, the header and storage go back to the account's name now and say so — kept, the new name
              // stood until the next visit to the panel, whose profile read put the old one back without a word
              // ...unless the account's row holds no name: the mount's save of the device's name was refused, profName
              // kept the row's "", and a bare focus and blur (nothing typed) re-sent it — refused again, that "" was put
              // over the device's own name and the next push carried the blank to the cloud. The device's name stands
              // ...and bounded (15 s) like the mount's save and the push: a write that never answered reached neither
              // branch, the new name stood on screen without a word and the next visit's profile read put the old one back
              .catch(e2 => { if (profKnown.current && profName) onName(profName); setErr(notSaved + humanError(e2, uiLang)); }); } }}
            placeholder={T("你的名字", "Nama kamu", "Your name", uiLang)} />
        </label>

        {foreign && linkOnly
          ? <>
              <p className="acct-note">
                {T("你是通过邮件里的链接登录的，而这台设备上的学习记录属于另一个账号。确认这是你的账号后再决定怎么处理。",
                   "Kamu masuk lewat tautan di email, dan data belajar di perangkat ini milik akun lain. Pastikan dulu ini akunmu sebelum memutuskan.",
                   "You signed in through an emailed link, and the progress on this device belongs to another account. Make sure this is your account before deciding.", uiLang)}
              </p>
              <div className="acct-actions">
                <button className="acct-btn" onClick={() => setLinkOnly(false)} disabled={busy}>
                  {T("这是我的账号", "Ini akunku", "This is my account", uiLang)}
                </button>
              </div>
            </>
          : foreign
          ? <>
              <p className="acct-note">
                {T("这台设备上的学习记录属于另一个账号。要怎么处理？",
                   "Data belajar di perangkat ini milik akun lain. Mau diapakan?",
                   "The progress on this device belongs to another account. What should happen to it?", uiLang)}
              </p>
              <div className="acct-actions">
                <button className="acct-btn" onClick={() => chooseLink("merge")} disabled={busy}>
                  {T("合并进这个账号", "Gabungkan ke akun ini", "Merge into this account", uiLang)}
                </button>
                <button className="acct-btn ghost" onClick={() => chooseLink("replace")} disabled={busy || !!confirmReplace}>
                  {T("只用云端记录", "Pakai data cloud saja", "Use the cloud copy only", uiLang)}
                </button>
              </div>
              {confirmReplace && <>
                <p className="acct-err">
                  {confirmReplace.unsynced && T("这台设备上有上一个账号的练习记录还没有同步到它的云端。",
                     "Perangkat ini masih menyimpan latihan akun sebelumnya yang belum tersinkron ke cloud-nya. ",
                     "This device holds practice of the previous account that has not reached its cloud copy. ", uiLang)}
                  {confirmReplace.reviews > 0 && T(`${confirmReplace.reviews} 个词的复习计划只存在这台设备上，从不同步。`,
                     `Jadwal pengulangan untuk ${confirmReplace.reviews} kata hanya ada di perangkat ini dan tidak pernah disinkronkan. `,
                     `The review schedule for ${confirmReplace.reviews} ${confirmReplace.reviews === 1 ? "word" : "words"} lives only on this device and is never synced. `, uiLang)}
                  {T("只用云端记录会把它们从这台设备上删除，之后无法找回。要保留，可以先在数据统计页导出备份", "Memakai data cloud saja akan menghapusnya dari perangkat ini dan tidak bisa dikembalikan. Untuk menyimpannya, ekspor cadangan dulu di halaman statistik", "Using the cloud copy only deletes it from this device for good. To keep it, export a backup from Statistics first", uiLang)}
                  {confirmReplace.unsynced && T("，或者让那个账号登录一次完成同步", ", atau minta akun itu masuk sekali untuk menyinkronkan", ", or have that account sign in once to sync", uiLang)}
                  {T("。", ".", ".", uiLang)}
                </p>
                <div className="acct-actions">
                  <button className="acct-btn ghost" onClick={() => chooseLink("replace", true)} disabled={busy}>
                    {T("仍然删除，只用云端记录", "Tetap hapus, pakai data cloud", "Delete it, use the cloud copy", uiLang)}
                  </button>
                  <button className="acct-btn" onClick={() => setConfirmReplace(null)} disabled={busy}>
                    {T("取消", "Batal", "Cancel", uiLang)}
                  </button>
                </div>
              </>}
            </>
          : linkOnly
          ? <p className="acct-note">
              {T("你是通过邮件里的链接登录的。确认这是你的账号后，点“立即同步”把这台设备上的学习记录加入账号。",
                 "Kamu masuk lewat tautan di email. Kalau ini memang akunmu, tekan “Sinkronkan sekarang” untuk menggabungkan data di perangkat ini ke akun.",
                 "You signed in through an emailed link. If this is your account, press “Sync now” to add this device's progress to it.", uiLang)}
            </p>
          : cloudNewer && <p className="acct-note">
              {T("云端有这台设备还没有的记录。", "Cloud punya data yang belum ada di perangkat ini.", "The cloud has progress this device does not.", uiLang)}
              <button className="acct-link" style={{ marginTop: 0, marginLeft: 6 }} onClick={pullNow} disabled={busy}>
                {T("合并到本机", "Gabungkan ke sini", "Merge it here", uiLang)}
              </button>
            </p>}

        <div className="acct-actions">
          {!foreign && <button className="acct-btn" onClick={pushNow} disabled={busy}>
            {T("立即同步", "Sinkronkan sekarang", "Sync now", uiLang)}
          </button>}
          {/* signOut() first pushes for up to 5 s: say so, and do not take a second press. Its first, synchronous step
              drops a reset link this tab holds, and the card goes with it now rather than at SIGNED_OUT, up to 20 s later */}
          <button className="acct-btn ghost" disabled={busy || redeeming} onClick={async () => { setErr(""); setBusy(true); setMsg(T("正在退出…", "Sedang keluar…", "Signing out…", uiLang)); try { const out = signOut(() => { outUnpushed.current = true; }); setResetPending(resetLinkPending()); await out; } finally { setBusy(false); setMsg(""); } }}>
            {T("退出登录", "Keluar", "Sign out", uiLang)}
          </button>
        </div>
        {syncedAt && <p className="acct-note">{T("上次同步 ", "Terakhir disinkronkan ", "Last synced ", uiLang)}{syncedAt}</p>}
        <div role="status">
          {noteText && <p className="acct-ok">{noteText}</p>}
          {msg && <p className="acct-ok">{msg}</p>}
          {urlErr && <p className="acct-err">{linkError(urlErr, uiLang)}</p>}
          {err && <p className="acct-err">{err}</p>}
        </div>
      </div>
      <p className="acct-note">
        {T("登录后，学习记录、错词本、收藏和连续天数会跟着账号走，换手机也在。",
           "Setelah masuk, progres, daftar kata salah, favorit, dan hari beruntun ikut akunmu — ganti HP pun tetap ada.",
           "Once signed in, your progress, mistakes, favorites and streak follow the account across devices.", uiLang)}
      </p>
    </div>;
  }

  return <div className="acct">
    {resetCard}
    <div className="acct-card">
      <div className="acct-tabs">
        <button className={mode === "in" ? "on" : ""} aria-pressed={mode === "in"} onClick={() => { setMode("in"); setErr(""); }}>
          {T("登录", "Masuk", "Sign in", uiLang)}
        </button>
        <button className={mode === "up" ? "on" : ""} aria-pressed={mode === "up"} onClick={() => { setMode("up"); setErr(""); }}>
          {T("注册", "Daftar", "Sign up", uiLang)}
        </button>
      </div>
      <form onSubmit={submit}>
        {mode === "up" && <label className="acct-field">
          <span>{T("名字", "Nama", "Name", uiLang)}</span>
          <input value={formName} maxLength={24} onChange={e => setFormName(e.target.value)}
            placeholder={T("你的名字", "Nama kamu", "Your name", uiLang)} />
        </label>}
        <label className="acct-field">
          <span>{T("邮箱", "Email", "Email", uiLang)}</span>
          <input type="email" required autoComplete="email" value={email}
            onChange={e => { setEmail(e.target.value); setTypo(suggestEmail(e.target.value, true)); }}
            onBlur={e => setTypo(suggestEmail(e.target.value))}
            placeholder="name@example.com" />
        </label>
        {typo && <button type="button" className="acct-typo"
          onClick={() => { setEmail(typo); setTypo(null); }}>
          {T(`是不是想输 ${typo}？点这里改。`, `Maksudmu ${typo}? Ketuk untuk memperbaiki.`, `Did you mean ${typo}? Tap to fix.`, uiLang)}
        </button>}
        <label className="acct-field">
          <span>{T("密码", "Kata sandi", "Password", uiLang)}</span>
          <input type="password" required minLength={6}
            autoComplete={mode === "up" ? "new-password" : "current-password"}
            value={password} onChange={e => setPassword(e.target.value)}
            placeholder={T("至少 6 位", "Minimal 6 karakter", "At least 6 characters", uiLang)} />
        </label>
        <button className="acct-btn primary" type="submit" disabled={busy}>
          {busy ? T("处理中…", "Memproses…", "Working…", uiLang)
                : mode === "up" ? T("注册", "Daftar", "Sign up", uiLang)
                                : T("登录", "Masuk", "Sign in", uiLang)}
        </button>
      </form>
      {mode === "in" && <button className="acct-link" onClick={forgot}>
        {T("忘记密码？", "Lupa kata sandi?", "Forgot password?", uiLang)}
      </button>}
      <div role="status">
        {ended && <p className="acct-err">
          {T("这台设备已被退出登录：账号的密码可能在别的设备上改过，这会让其他设备上的登录失效。从那以后的练习只保存在这台设备上，没有同步；重新登录后会继续同步。",
             "Perangkat ini sudah dikeluarkan dari akun: kata sandi akun mungkin diganti di perangkat lain, dan itu mengakhiri sesi di perangkat lain. Latihan sejak itu hanya tersimpan di perangkat ini dan tidak disinkronkan; masuk lagi untuk melanjutkan sinkronisasi.",
             "This device was signed out: the account's password was probably changed on another device, which ends the sign-ins elsewhere. Practice since then is saved only on this device and not synced; sign in again to keep syncing.", uiLang)}
          <button className="acct-link" style={{ marginTop: 0, marginLeft: 6 }} type="button" onClick={dismissSessionEnded}>
            {T("知道了", "Mengerti", "Got it", uiLang)}
          </button>
        </p>}
        {noteText && <p className="acct-ok">{noteText}</p>}
        {msg && <p className="acct-ok">{msg}</p>}
        {/* the first server (frozen 2026-11-28) was replaced on 2026-12-14 with none of its accounts */}
        {msg && oldServerNote && <p className="acct-note" style={{ marginTop: 6 }}>
          {T("2026 年 12 月 14 日之前注册的账号在旧服务器上，已经没有了。用同一个邮箱重新注册即可，这台设备上的记录会存进新账号。",
             "Akun yang dibuat sebelum 14 Desember 2026 ada di server lama dan sudah hilang. Daftar lagi dengan email yang sama; data di perangkat ini akan masuk ke akun baru.",
             "Accounts made before December 14, 2026 were on the old server and are gone. Sign up again with the same address; this device's progress goes into the new account.", uiLang)}
        </p>}
        {urlErr && <p className="acct-err">{linkError(urlErr, uiLang)}</p>}
        {err && <p className="acct-err">{err}</p>}
      </div>
    </div>
    <p className="acct-note">
      {T("不登录也能练。登录只是为了让记录跟着你换设备。",
         "Tanpa akun pun tetap bisa latihan. Akun hanya membuat progresmu ikut pindah perangkat.",
         "You can practice without an account. Signing in only makes your progress portable.", uiLang)}
    </p>
  </div>;
}
