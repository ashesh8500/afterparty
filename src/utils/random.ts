const roomNames = [
  'Late Check-In',
  'Kitchen Counter',
  'Rooftop Ramble',
  'Postgame Glow',
  'Couch Circle',
  'Soft Launch',
  'Moonlight Corner',
  'Last Call',
];

export function getRoomNameSuggestion() {
  return roomNames[Math.floor(Math.random() * roomNames.length)];
}
