# SIMAD Online

[Open SIMAD Online](https://simad.sominvo.com/) · [Join multiplayer](https://simad.sominvo.com/room.html?live)

Explore a virtual SIMAD University campus, meet classmates and walk into Classroom E-3. The multiplayer campus includes customizable avatars, proximity voice, chat, dances and a shared presentation screen. The architecture is an approximate reconstruction.

## Run locally

Use Node.js 24 and Bash. The browser libraries are included under `docs/vendor`.

```sh
npm run build
npm test
npm run dev
```

Open [localhost:5173](http://localhost:5173/). Open a second tab to test multiplayer. Rebuild and restart after edits. The local preview uses an in-memory database that resets on restart. Keep the development server on a trusted network. It does not provide hosted sign-in.

## Controls

- Walk with WASD or the arrow keys. Hold Shift to run.
- Click or drag to look around. Escape releases the pointer.
- Press E at a door, desk or digital screen to interact.
- Press G to dance. Move to stop.
- On touchscreens, use the joystick and swipe to look.

## Voice chat

Join multiplayer on HTTPS or localhost. Tap the mic and allow access to speak. Listening works with the mic off. Campus voice stays at full volume through 16 metres and fades to silence at 32 metres. Classmates in E-3 hear one another at full volume through 8 metres and fade to silence at 16 metres. The presenter and everyone in E-3 can hear each other at any distance. Changing areas switches the mic off.

If playback is blocked, tap **Tap to hear voice**. With your mic muted, open Settings to choose an input and use **Test my mic** for three seconds of private playback. **Test sound** checks the speakers. The receiving count beside the meter reflects recent playback acknowledgements from other browsers. It cannot tell whether a physical speaker is muted.

Direct voice prefers WebRTC with Opus. Updated clients start encrypted backup until the receiving browser detects direct sound. On the public campus, each speaker sends one encrypted backup packet over Supabase Realtime. Each packet has a fresh key wrapped separately for each eligible listener. A listener that stops receiving packets can switch to the targeted relay even if connection pings still work. The existing message relay handles WebSocket outages and older clients. Assigned classes keep their existing private channels.

For a local test, run `npm run build` then `node scripts/voice-test.mjs` with Node 24. Open the printed URL and start the two-player test. It uses generated tones and an in-memory campus. Add `?blocked&lag=150` to disable WebRTC and delay each response by 150 ms. Use `?local` to check private playback. Use `?range&blocked&socket&lag=160` to measure two-way campus playback, leave and return to range, and simulate losing an incoming link. The default harness disables WebSockets. Use `?trio&socket&blocked&lag=525` for three simultaneous 3D players with generated audio sent through the configured Supabase project. That test still uses the local database for signalling and presence. Add `legacy` to simulate missing AudioWorklet support.

For an isolated six-speaker test use `?crowd=6&blocked&lag=300&budget=100&interrupt`. The test uses a local channel simulator, an artificial cap on outgoing audio messages and a simulated audio outage. It checks that each listener receives audio, switches to the relay and recovers. The cap is a test parameter. Service quotas and actual network traffic also depend on the number of recipients.

## GitHub Pages

Pages redirects campus links to the production domain. Only Vercel can serve the authentication routes in this build.

## Vercel sign-in

Keep the repository root as the project directory and keep the domain on Vercel. The production callback is `https://simad.sominvo.com/api/auth`. Register it exactly in an approved [OpenAI website client](https://developers.openai.com/siwc/request-client-id). Configure server environment variables in Vercel before merging.

- `OPENAI_CLIENT_ID` is the approved website client ID. A regular API key or a Sites project ID cannot be used here.
- `OPENAI_CLIENT_SECRET` is required only for confidential clients.
- `SIMAD_SESSION_SECRET` must be an independent random secret with at least 32 bytes of entropy. Rotate it to invalidate all campus sessions.
- `SUPABASE_SECRET_KEY` is a server-only Supabase secret key for the project in `lib/student.js`. Never place it in `docs/`, a public variable or a commit.

The sign-in page uses the current tab. The API checks state, PKCE, ID token signature and claims, including verified email. The campus expects the existing Supabase sign-up trigger to create a student in `public.profiles` with default settings. Verify the trigger and permissions in the target project first. The OpenAI identity digest is stored in admin-controlled Auth metadata. Existing verified accounts keep their role. Changes of email and identity conflicts require manual review. Players receive an eight-hour campus cookie. The assigned lecture dashboard still requires a separate academic account session. Sign out of each session on shared devices.

The Vercel relay validates the campus cookie before forwarding a pseudonymous per-tab ID and game data to the multiplayer worker. It keeps the browser on the custom domain. It does not change access on the independent legacy worker. Before claiming a private shared world, also restrict that worker to authenticated relay traffic or isolate the production room. Never forward account cookies or tokens.

Run `npm run build && npm test` with Node 24. Tests simulate the identity provider and Supabase. On deployment, check a new and returning account, one student profile per account, an existing staff role, refused consent, expired sessions, sign-out, direct room URLs, and two-player voice. Do not promote an unconfigured build. The preview hostname intentionally cannot start a production OAuth flow.

## Full server deployment

The public campus needs the server in `worker/index.js` and a D1 database bound as `DB`. Apply `drizzle/` migrations in order. The build packages the application into `dist/server/index.js`. GitHub Pages alone cannot run the multiplayer server.

The original deployment uses ChatGPT Sites for authenticated profile storage. A different host must authenticate users and strip client-supplied identity headers before forwarding requests to the worker. Configure the hosting manifest for your own project.

Assigned lectures use Supabase separately. Review the SQL in `supabase/migrations/` against a fresh project, replace the browser publishable settings in `docs/config.js` with your own, and test access control in an isolated database. Never place server keys in browser code. No live database contents, accounts or original campus recordings are included.
