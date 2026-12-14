# Why repeated clicks made Studio busier

At 361f60a, both handlers awaited authentication while the original submit control remained enabled and unchanged. The shared error wrapper caught exceptions but had no in-flight lock. After a successful response, enter(true) fetched summaries before showing anything. For a valid cookie the startup probe already held those summaries, yet enter fetched them again. A late probe could also finish during manual entry.

A built Chromium page with a 120 ms login response and 100 ms list response reproduced ten logins, ten authenticated lists and ten overviews for ten rapid activations on each form. A single click worked in isolation. This proves a missing pending state, amplification and a redundant restoration path. It does not establish that the first click was lost on the user's device. Hosted network and provider delays remain unquantified.

The shared submit handler locks both forms synchronously. Manual entry supersedes the startup result. Successful authentication reveals a loading panel with Lock available. Role-dependent controls wait for summaries. A failed summary can be retried without authentication unless the session was rejected. Overview loads separately. Restoration uses the authorized response directly.

The named endpoint counts all attempts per address for ten minutes. A long test initially encountered the fifteen-attempt limit. Repeated real clicks can therefore compound the problem. No rate limit was changed.
