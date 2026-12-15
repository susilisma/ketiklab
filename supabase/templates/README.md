# Auth email templates

The Supabase dashboard holds these; the files here are the copy of record. A change goes live only when
someone pastes it into the dashboard: Authentication → Emails → Templates. The project was created
after 2026-06-03 on the free plan, so the templates can be edited only while a custom SMTP server is set
(Authentication → Emails → SMTP Settings).

## Reset Password

- Subject: `KetikLab 重置密码 · Reset kata sandi · Reset your password`
- Body: [reset-password.html](reset-password.html)

The link is `https://ketiklab.com/?view=account&ui=<zh|id|en>&reset={{ .TokenHash }}`, not `{{ .ConfirmationURL }}`.
GoTrue's own link (GET /auth/v1/verify) spends the account's one recovery token on the first request,
so a mail scanner (Microsoft Safe Links and the like) that opened it first left the learner with a
dead link. Opening this one spends nothing: `src/cloud.ts` reads the `reset` parameter at load, keeps
the hash in sessionStorage and takes it out of the address bar, and the account panel offers a button
("继续重置密码"); the press calls `verifyOtp({ token_hash, type: "recovery" })`. The parameter's name,
`view=account`, `ui=` and the button's wording in the mail are tied to that code: change them together.
All three buttons carry the same `{{ .TokenHash }}`; only `ui=` differs.

The mail is in three languages, and each language's paragraph has its own button whose link names that
language in `ui=`: a learner opening the mail on a device the site has never seen lands in the language
they read the mail in, not the browser's. `ui=` is the parameter the landing pages already use (`src/App.tsx`
ENTRY): it is remembered on the device as `ketiklab-ui` until the learner saves a choice of their own, and a
saved choice (`ketiklab-langs`) always wins over it. While the account panel shows for a reset, the
first-visit language dialog waits until the learner leaves the panel, so it never covers the card or the
new-password form.

Mails of the default template (`{{ .ConfirmationURL }}`, landing with `#access_token=…&type=recovery`)
keep working, so switching templates strands no mail already sent.

The link lives one hour (Email OTP expiration 3600 s), and a newer request voids the older mail.
