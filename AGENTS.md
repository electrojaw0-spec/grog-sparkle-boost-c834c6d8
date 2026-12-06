# Architecture

- Keep the home dashboard as links to existing feature routes, with feature-card styling in the shared Button variants and semantic dashboard tokens; this prevents duplicate features and isolates the redesign from feature logic.

- Keep trial duration and expiry calculation in the browser-safe trial module used by the server check, so boundary tests cover the same rule as production; trial start is the later of the server-recorded device creation time and the trial launch moment, so pre-launch users get a full trial.
- Tutor payment decisions must wait for entitlement checks to finish and never override an active trial or subscription; this avoids transient loading states opening a sticky payment overlay.
- Versus uses persisted absolute deadlines and shared browser-safe scoring rules; online submissions lock the room row and compare the round before updating, preventing simultaneous answers or reconnects from stalling or double-scoring a round.- Guest-facing tables (posts, likes, comments, profiles, versus_rooms) have no browser access policies; all reads and writes go through server functions that verify the device secret or a hashed per-seat Versus secret, because there is no sign-in.
- Tournament rooms, memberships, audience events, predictions, and winner votes have no browser access policies; all reads and mutations go through verified server functions backed by optimistic version compare-and-swap (`tournament_compare_swap`) and SQL audience RPCs so spectators cannot alter official scores or match state.
- The Capacitor shell loads the hosted site instead of bundling a static copy, and browser-only install prompts and service-worker registration are skipped when the native bridge is present; this keeps server-rendered features working in the native app and stops the shell from offering a duplicate install.

- Tutor presentation uses AI Elements inside a route-scoped full-screen dark theme and visual-viewport sizing; keep the composer outside the single transcript scroller and preserve existing streaming, image compression, and entitlement logic.
