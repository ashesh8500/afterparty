#!/usr/bin/env node

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

function parseEnvFile(filePath) {
  if (!existsSync(filePath)) return {};

  const content = readFileSync(filePath, 'utf8');
  const lines = content.split(/\r?\n/);
  const values = {};

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line || line.startsWith('#')) continue;

    const separatorIndex = line.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim().replace(/^['"]|['"]$/g, '');

    values[key] = value;
  }

  return values;
}

function extractProjectRef(supabaseUrl) {
  try {
    const hostname = new URL(supabaseUrl).hostname;
    const [projectRef] = hostname.split('.');
    return projectRef || '';
  } catch {
    return '';
  }
}

function run(command, args, env) {
  const printable = [command, ...args].join(' ');
  console.log(`\n$ ${printable}`);

  const result = spawnSync(command, args, {
    stdio: 'inherit',
    cwd: resolve('.'),
    env: {
      ...process.env,
      ...env,
    },
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const rootEnv = parseEnvFile(resolve('.env'));
const localFunctionEnv = parseEnvFile(resolve('supabase/.env.local'));
const mergedEnv = {
  ...rootEnv,
  ...localFunctionEnv,
  ...process.env,
};

const requiredKeys = [
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'LIVEKIT_URL',
  'LIVEKIT_API_KEY',
  'LIVEKIT_API_SECRET',
];

const missingKeys = requiredKeys.filter((key) => !mergedEnv[key]);

if (missingKeys.length) {
  console.error('Missing required setup values:');
  for (const key of missingKeys) {
    console.error(`- ${key}`);
  }

  if (!mergedEnv.LIVEKIT_API_KEY || !mergedEnv.LIVEKIT_API_SECRET) {
    console.error(
      '\nLiveKit note: the project id / URI / URL are not enough for token minting. You still need a LiveKit API key and API secret.',
    );
  }

  console.error('\nFill /Users/asheshkaji/projects/afterparty/.env and /Users/asheshkaji/projects/afterparty/supabase/.env.local, then rerun npm run setup:backend.');
  process.exit(1);
}

const projectRef = mergedEnv.SUPABASE_PROJECT_REF || extractProjectRef(mergedEnv.SUPABASE_URL);

if (!projectRef) {
  console.error(
    'Could not derive the Supabase project ref from SUPABASE_URL. Set SUPABASE_PROJECT_REF in your shell and rerun npm run setup:backend.',
  );
  process.exit(1);
}

console.log(`Using Supabase project ref: ${projectRef}`);
console.log('If Supabase CLI is not logged in yet, run npx supabase@latest login first.');

run('npx', ['supabase@latest', 'link', '--project-ref', projectRef], mergedEnv);
run('npx', ['supabase@latest', 'db', 'push'], mergedEnv);
run(
  'npx',
  [
    'supabase@latest',
    'secrets',
    'set',
    `LIVEKIT_API_KEY=${mergedEnv.LIVEKIT_API_KEY}`,
    `LIVEKIT_API_SECRET=${mergedEnv.LIVEKIT_API_SECRET}`,
    `LIVEKIT_URL=${mergedEnv.LIVEKIT_URL}`,
  ],
  mergedEnv,
);
run('npx', ['supabase@latest', 'functions', 'deploy', 'livekit-token', '--no-verify-jwt'], mergedEnv);
run('npx', ['supabase@latest', 'functions', 'deploy', 'notify', '--no-verify-jwt'], mergedEnv);

console.log('\nBackend setup complete.');
console.log('Next steps:');
console.log('1. Run npx eas-cli@latest init and copy the project id into .env as EXPO_PUBLIC_EAS_PROJECT_ID.');
console.log('2. Run npx expo run:ios for simulator or npx eas-cli@latest build --profile development --platform ios for a real device.');
