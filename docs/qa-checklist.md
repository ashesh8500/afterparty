# QA Checklist

## Auth and onboarding

- [ ] Email OTP sign up works on simulator and a physical iPhone.
- [ ] Returning users can sign in with a new OTP and land in the app without re-onboarding.
- [ ] Session persists after app restart.
- [ ] Username uniqueness is enforced.
- [ ] Profile photo upload writes to the `avatars` bucket and the profile updates with the public URL.

## Hallway and social graph

- [ ] Friends can be searched by username.
- [ ] Sending a friend request creates a `friend_requests` row.
- [ ] Accepting a friend request creates a `friendships` row and updates the hallway.
- [ ] Online friends appear in the hallway when the other client is foregrounded.
- [ ] Active rooms appear in the hallway with the correct privacy label and participant preview.

## Rooms and permissions

- [ ] Creating a room inserts `rooms`, `room_members`, and updates the host presence.
- [ ] An `open` room allows a friend to join directly.
- [ ] A `knock` room blocks direct join, creates a `room_knocks` row, and allows the host to accept.
- [ ] A host accepting a knock allows the requester to join.
- [ ] An `invite_only` room is only joinable by invited users.
- [ ] A `locked` room blocks non-invited users.
- [ ] Privacy changes from the room screen update the backend and hallway cards.
- [ ] Leaving the room clears `current_room_id` and active membership.

## Live video, chat, and reactions

- [ ] Video and audio work between two devices in the same room.
- [ ] Mic toggle, camera toggle, and camera flip work on device.
- [ ] In-room chat inserts `messages` rows and updates live on both clients.
- [ ] Emoji reactions show locally and across participants in the current room.

## Notifications

- [ ] Push token registration writes to `push_tokens` on a physical iPhone.
- [ ] Creating room invites sends Expo push notifications through the `notify` function.
- [ ] Knocking sends a notification to the room host.
- [ ] Accepting a knock sends a notification to the requester.
- [ ] Starting an open or knock room can send friend-activity notifications when enabled.

## Reliability and polish

- [ ] Empty hallway, empty friends, and empty room-chat states render without crashes.
- [ ] App launches into dark mode with correct safe-area spacing on modern iPhones.
- [ ] Loading and error states are readable on every critical screen.
- [ ] `npm run typecheck` passes locally.
