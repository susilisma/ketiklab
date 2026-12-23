// What the bundle puts in place of @supabase/realtime-js, storage-js and functions-js (vite.config.ts).
// The app uses supabase.auth and supabase.from() alone, but createClient builds a RealtimeClient and a
// StorageClient in its constructor whether or not they are used, so all three libraries (about 290 kB
// of source, a quarter of the bundle's code past React) were downloaded and parsed on every first visit.
// Only the names supabase-js imports from them are here. The one call that reaches them is the realtime
// client's setAuth, which supabase-js makes on every sign-in, token refresh and sign-out: a no-op, since
// no channel is ever opened. Calling anything else of theirs throws, so a future use is found at once.
const unused = (what: string) => { throw new Error(`KetikLab bundles no ${what} client (src/supabase-unused.ts)`); };

export class RealtimeClient {
  constructor(..._args: unknown[]) {}
  setAuth(..._args: unknown[]) { return Promise.resolve(); }
  channel(): never { return unused("realtime"); }
  getChannels() { return []; }
  removeChannel() { return Promise.resolve("ok"); }
  removeAllChannels() { return Promise.resolve([]); }
}
export class StorageClient {
  constructor(..._args: unknown[]) {}
  from(): never { return unused("storage"); }
}
export class FunctionsClient {
  constructor(..._args: unknown[]) {}
  invoke(): never { return unused("functions"); }
}
export class StorageApiError extends Error {}
export class FunctionsError extends Error {}
export class FunctionsFetchError extends FunctionsError {}
export class FunctionsHttpError extends FunctionsError {}
export class FunctionsRelayError extends FunctionsError {}
export const FunctionRegion = {};
