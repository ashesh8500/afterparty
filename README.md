# Afterparty

Afterparty is a real alpha-quality mobile social hangout app inspired by Houseparty. It is built as a native Expo app with a hosted backend and hosted realtime media:

- Expo React Native + TypeScript
- Expo Router
- Supabase auth, Postgres, storage, RLS, and Edge Functions
- LiveKit Cloud for realtime video/audio
- Expo Notifications for push
- EAS Build for installable iPhone dev builds

The repo is designed to run locally, test in iOS simulator, and then install on a physical iPhone through a development build.

You do not need global Supabase or EAS CLIs if you use the `npx` commands documented below.

Fast backend bootstrap:

```bash
npm run setup:backend
```

That command reads `.env` and `supabase/.env.local`, links the Supabase project, pushes the migration, sets the LiveKit secrets, and deploys the Edge Functions.

## What’s implemented

- Email OTP auth flow
- Profile creation with username, vibe, and avatar upload
- Friend requests and friendships
- Hallway screen with online friends, active rooms, invites, knocks, and empty states
- Room creation with privacy states: `open`, `knock`, `invite_only`, `locked`
- LiveKit-powered room join flow with a real server-side token endpoint
- Multi-person room UI with video, audio controls, camera flip, reactions, and chat
- Push token registration and server-side invite / knock notifications
- Supabase SQL migration with RLS and helper RPCs

## Project structure

```text
app/
src/
  components/ui
  features/auth
  features/home
  features/friends
  features/rooms
  features/profile
  lib/supabase
  lib/livekit
  lib/notifications
  providers
  store
supabase/
  migrations
  functions/livekit-token
  functions/notify
docs/
```

## Local setup

```bash
npm install
cp .env.example .env
cp supabase/.env.local.example supabase/.env.local
```

Fill in the env values, then follow the full setup guide:

- [`docs/setup.md`](./docs/setup.md)

## Core commands

```bash
npm start
npx expo run:ios
npm run setup:backend
npx eas-cli@latest build --profile development --platform ios
npm run supabase:db:push
npm run supabase:functions:deploy
npm run typecheck
```

## Testing checklist

- [`docs/qa-checklist.md`](./docs/qa-checklist.md)

## Notes

- LiveKit does not work in Expo Go. Use a development build.
- The LiveKit API secret is only used inside the Supabase Edge Function token endpoint.
- Push notifications require a physical device plus EAS/APNs configuration.
