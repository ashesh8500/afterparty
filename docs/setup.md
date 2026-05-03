# Afterparty Setup

This repo is built for:

- Expo React Native with TypeScript and Expo Router
- Supabase for auth, data, storage, RLS, and Edge Functions
- LiveKit Cloud for realtime audio/video
- Expo Notifications for device push
- EAS Build for dev-client and device installs

LiveKit requires a development build. Expo Go is not enough for this app.

## 1. Prerequisites

- Node.js 20+
- npm 10+
- Xcode 16+ for iOS simulator/device work
- A Supabase project
- A LiveKit Cloud project

You can use `npx supabase@latest` and `npx eas-cli@latest` if you do not want global CLIs installed.

## 2. Install the app

```bash
npm install
cp .env.example .env
cp supabase/.env.local.example supabase/.env.local
```

Fill in every value in `.env` and `supabase/.env.local`.

If you want the shortest backend path after filling those files, run:

```bash
npm run setup:backend
```

That single command will:

- link the Supabase CLI to your hosted project
- push the database migration
- set the LiveKit secrets for hosted Edge Functions
- deploy `livekit-token` and `notify`

Required values:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`
- `LIVEKIT_URL`
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`
- `EXPO_PUBLIC_LIVEKIT_URL`
- `EXPO_PUBLIC_EAS_PROJECT_ID`

## 3. Supabase project setup

### Auth

In the Supabase dashboard:

1. Create a new project.
2. Go to `Authentication`.
3. Enable Email auth with OTP/code sign-in.
4. Use the app’s email-code flow. This repo does not depend on password auth.
5. In `Authentication > URL Configuration`, add this redirect URL:

```text
afterparty://auth/callback
```

6. In `Authentication > Email Templates`, update both `Confirm signup` and `Magic Link` to include both the OTP code and the deep link. Use:

- [`./supabase-email-template.md`](./supabase-email-template.md)

If you are still seeing email links that target `http://localhost:3000`, request a fresh sign-in email after updating the app and the Supabase redirect settings. Old emails keep the old redirect.

### Database and RLS

If you are using the one-command bootstrap above, you can skip this section. Otherwise, link the CLI to your hosted project manually:

```bash
npx supabase@latest login
npx supabase@latest link --project-ref YOUR_PROJECT_REF
```

Push the schema:

```bash
npm run supabase:db:push
```

This migration creates:

- `profiles`
- `friendships`
- `friend_requests`
- `rooms`
- `room_members`
- `room_invites`
- `room_knocks`
- `messages`
- `push_tokens`
- `notification_events`

It also installs:

- row-level security policies
- room permission helper functions
- room creation / join / leave / invite / knock RPCs
- realtime publication updates for the hallway and room screens

### Storage

The migration creates a public `avatars` bucket plus authenticated upload rules that restrict writes to each user’s own folder.

### Demo seed

After you have created two real auth users through the app, replace the UUIDs in [`../supabase/seed_demo.sql`](../supabase/seed_demo.sql) and run it in the Supabase SQL editor. It creates a friendship plus a sample open room and invite.

## 4. LiveKit Cloud setup

1. Create a LiveKit Cloud project.
2. Copy the project URL, API key, and API secret into `.env` and `supabase/.env.local`.
3. Do not put the LiveKit API secret in Expo public env vars.

If you currently only have the LiveKit project id, URI, and URL, that is still incomplete for this app. The Supabase Edge Function needs both:

- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

This repo uses a Supabase Edge Function token endpoint:

- [`../supabase/functions/livekit-token/index.ts`](../supabase/functions/livekit-token/index.ts)

That function:

- authenticates the caller with Supabase auth
- checks room access through `room_access_snapshot`
- mints a LiveKit access token server-side
- returns the token and LiveKit URL to the app

## 5. Supabase Edge Functions

For hosted Supabase Edge Functions, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are available by default from Supabase. You only need to add the LiveKit secrets on the remote project:

```bash
npx supabase@latest secrets set \
  LIVEKIT_API_KEY=YOUR_LIVEKIT_API_KEY \
  LIVEKIT_API_SECRET=YOUR_LIVEKIT_API_SECRET \
  LIVEKIT_URL=wss://YOUR_PROJECT.livekit.cloud
```

Deploy the functions:

```bash
npm run supabase:functions:deploy
```

For local function serving against your hosted project:

```bash
npm run supabase:functions:serve
```

Local serving uses [`../supabase/.env.local.example`](../supabase/.env.local.example), which should include both the `SUPABASE_*` values and the LiveKit secrets.

Edge functions included:

- [`../supabase/functions/livekit-token/index.ts`](../supabase/functions/livekit-token/index.ts)
- [`../supabase/functions/notify/index.ts`](../supabase/functions/notify/index.ts)

`notify` writes notification-event records and sends Expo push notifications for invites, knocks, knock acceptance, and friend activity.

## 6. EAS and Expo config

Initialize Expo application ownership and obtain an EAS project id:

```bash
npx eas-cli@latest login
npx eas-cli@latest init
```

Copy the generated project id into:

- `EXPO_PUBLIC_EAS_PROJECT_ID`

Bundle identifiers / package names default to `com.afterparty.alpha`. Replace them in `.env` before shipping a real build.

## 6.1 Apple Developer account setup

For simulator-only work, a paid Apple Developer Program membership is not required.

For installable iPhone builds that you can put on your phone and your friend's phone, use a paid Apple Developer Program membership on your account. Your friend does not need their own membership.

Recommended path:

1. Enroll your Apple ID in the Apple Developer Program.
2. Turn on two-factor authentication for that Apple ID if it is not already enabled.
3. In Xcode, open `Settings > Accounts` and sign in with that Apple ID.
4. Use a unique bundle identifier in `.env`, for example:

```text
EXPO_PUBLIC_IOS_BUNDLE_IDENTIFIER=com.ashesh.afterparty
```

5. Register your phone:

```bash
npx eas-cli@latest device:create
```

6. Register your friend's phone:

```bash
npx eas-cli@latest device:create
```

Share the generated registration link with your friend so they can install the temporary device-registration profile on their iPhone.

7. After both devices are registered, create a new iOS build. Devices added after a build is created will not be able to install that older build.

For your own phone with live Metro debugging, use a development build:

```bash
npx eas-cli@latest build --profile development --platform ios
```

For a shareable build that your friend can install and run without your laptop or Metro, use an internal distribution build:

```bash
npx eas-cli@latest build --profile preview --platform ios
```

8. Send your friend the EAS install link for the `preview` build.

That is the simplest real-device path for this repo:

- `development` profile for your device while you iterate
- `preview` profile for your friend across the state

## 7. iOS simulator run

Because LiveKit depends on native WebRTC, do not use Expo Go.

Create a local dev client and launch the simulator:

```bash
npx expo run:ios
npm start
```

Then, from the running Metro server, open the app in the installed dev client.

## 8. Physical iPhone testing

For the first internal iOS build on a specific phone, register that device with EAS if prompted:

```bash
npx eas-cli@latest device:create
```

Create a development build:

```bash
npx eas-cli@latest build --profile development --platform ios
```

Install the build on your iPhone, then start Metro locally:

```bash
npm start
```

If your phone cannot reach Metro over local Wi-Fi, use:

```bash
npm start -- --tunnel
```

Open the development build and connect to the Metro instance. On iOS, make sure Developer Mode is enabled on the device.

## 9. Push notification setup

Push notifications require a real device.
For iOS APNs credentials through EAS, plan on using an Apple Developer account for the app identifier.

1. Configure iOS credentials with EAS:

```bash
npx eas-cli@latest credentials
```

2. Make sure APNs is configured for the app identifier.
3. Install the development build on the phone.
4. Launch the app once and confirm a row appears in `push_tokens`.
5. Trigger a room invite or knock flow from another client.

The app uses Expo push tokens and the `notify` Edge Function. It does not ship any server secret to the client.

## 10. Two-device dev shortcut

The quickest full-stack test path is:

1. Sign in on device A.
2. Sign in on device B with a different email.
3. Search and add the other user.
4. Accept the friend request.
5. Start an `open` room on device A.
6. Join from device B.
7. Repeat with `knock`, `invite_only`, and `locked`.

## 11. Verification commands

```bash
npm run typecheck
npx expo config --type public
```

Use the checklist in [`./qa-checklist.md`](./qa-checklist.md) before shipping an alpha build to testers.
