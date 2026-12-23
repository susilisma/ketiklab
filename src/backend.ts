// The two parts of supabase-js this app uses, wired the way its createClient() wires them: accounts (auth-js) and the
// profiles and progress tables (postgrest-js). createClient() also brings realtime, storage and functions, which nothing
// here calls: 110 kB of script that every first visit had to download and parse before its first card.
import { AuthClient } from "@supabase/auth-js";
import { PostgrestClient } from "@supabase/postgrest-js";

export type { Session } from "@supabase/auth-js";

export function createBackend(url: string, key: string, fetcher: typeof fetch) {
  const auth = new AuthClient({
    url: url + "/auth/v1",
    headers: { Authorization: `Bearer ${key}`, apikey: key },
    // where createClient() keeps the session: another name would sign every learner out
    storageKey: `sb-${new URL(url).hostname.split(".")[0]}-auth-token`,
    persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit",
    fetch: fetcher,
  });
  // a table request carries the learner's own token, or the public key while nobody is signed in
  const withToken: typeof fetch = async (input, init) => {
    const { data } = await auth.getSession();
    const headers = new Headers(init?.headers);
    if (!headers.has("apikey")) headers.set("apikey", key);
    if (!headers.has("Authorization")) headers.set("Authorization", `Bearer ${data.session?.access_token ?? key}`);
    return fetcher(input, { ...init, headers });
  };
  // offline, postgrest-js retries a read 3 times (1/2/4 s) before failing: the account page said nothing for 14 s
  const rest = new PostgrestClient(url + "/rest/v1", { schema: "public", fetch: withToken, retry: false });
  return { auth, from: (table: string) => rest.from(table) };
}
