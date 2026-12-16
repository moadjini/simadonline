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

Pages forwards campus links to the Vercel domain. A static host alone cannot run the authenticated multiplayer relay.

## Google sign-in

The campus, profile and assigned lectures use one Supabase session. The app has no password registration, login or recovery form. No Google secret, OpenAI credential or Supabase admin key belongs in the repository or the Vercel app.

1. Create a Web application in [Google Cloud Clients](https://console.cloud.google.com/auth/clients). Use `https://simad.sominvo.com` as the JavaScript origin and `https://simad.sominvo.com/api/google` as the exact authorized redirect URI. Keep the existing Supabase callback for any other clients.
2. Enable Google under [Supabase Auth providers](https://supabase.com/dashboard/project/oogoaeyvhnlrplburbqz/auth/providers). Enter the Google client ID and secret there. Use the email and profile scopes, save and confirm the provider is enabled.
3. In [URL configuration](https://supabase.com/dashboard/project/oogoaeyvhnlrplburbqz/auth/url-configuration) allow `https://simad.sominvo.com/` and set it as the Site URL. Ensure Google allows the desired audience. In testing mode, add test users.
4. Check that the existing auth.users insert trigger creates a student profile and settings. Returning accounts retain their role. Test a student and the existing administrator through Google before disabling the Email provider in Supabase. Disabling a provider affects other apps using this project. Keep all existing users and profiles.

The Google Identity Services button uses same-tab redirect mode, posting to the SIMAD domain. The callback checks Google's double-submit CSRF token. A one-time nonce in the initiating tab binds the Google ID token to that sign-in. Supabase verifies the token with signInWithIdToken. Keep nonce checks enabled. Only the public Google client ID appears in docs/signin.js. Set the app name and logo in the Google Auth Platform branding console. Supabase Auth validates the user and the Vercel relay checks the Google identity and OAuth authentication method before accepting multiplayer traffic. The relay caches successful checks for up to 30 seconds, bounded by token expiry. The relay forwards the Supabase user access token over HTTPS to the SIMAD multiplayer worker only when joining or requesting privileged actions. The worker checks the signed-in profile through Supabase RLS, stores a pseudonymous account key and never persists the token. Polling, voice and slide requests do not forward credentials.

## Shared campus moderation

In Participants, accounts with the Supabase profiles.role value admin can open Admin controls to lock empty seats or their own occupied seat, unlock them, or end movement restrictions. This includes the presenter chair. All players must unlock a locked seat through an admin before taking it. Click an avatar's head or use Manage in Participants to restrict movement for 5, 15 or 60 minutes. Restrictions apply to the account across tabs and expire automatically. Voice, chat and leaving the campus remain available. Student and teacher roles have no moderation powers on the shared campus. Assigned lectures retain their separate permissions.

Dance (G) offers Laugh to everyone. An admin within 2.5 m of a standing player can request an air kiss. Only that player can accept within 15 seconds. The server checks distance again before triggering the animation.

Apply the ordered D1 migrations and configure the hosted worker with CAMPUS_GOOGLE_KEY (the Supabase publishable key for this project) and ADMIN_WHATSAPP (international contact number). Missing configuration disables admin operations. The local sandbox uses simulated visits.

Run `npm run build && npm test` with Node 24. The automated checks simulate provider responses. Verify sign-in, returning accounts, rejected consent, expired sessions, sign-out, direct room URLs, classroom permissions and two-player voice on the configured domain. Preview URLs redirect to the production domain so the PKCE verifier stays on the original host.

## Full server deployment

The public campus needs the server in `worker/index.js` and a D1 database bound as `DB`. Apply `drizzle/` migrations in order. The build packages the application into `dist/server/index.js`. GitHub Pages alone cannot run the multiplayer server.

The original deployment uses ChatGPT Sites for authenticated profile storage. A different host must authenticate users and strip client-supplied identity headers before forwarding requests to the worker. Configure the hosting manifest for your own project.

Assigned lectures and the campus share Supabase Auth. Review the SQL in `supabase/migrations/` against a fresh project, replace the browser publishable settings in `docs/config.js` with your own, and test access control in an isolated database. Never place server keys in browser code. No live database contents, accounts or original campus recordings are included.
