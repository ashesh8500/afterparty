# Supabase Auth Email Template

Use this same template for both of these Supabase Dashboard templates:

- `Authentication > Email Templates > Confirm signup`
- `Authentication > Email Templates > Magic Link`

This gives users both paths:

- a 6-digit code they can enter inside the app
- a deep link that opens the app directly

## HTML template

```html
<h2>Afterparty</h2>
<p>Use this one-time code in the app:</p>
<p style="font-size: 32px; font-weight: 700; letter-spacing: 6px;">{{ .Token }}</p>
<p>Or open Afterparty directly:</p>
<p>
  <a
    href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email"
    style="display: inline-block; padding: 12px 18px; border-radius: 999px; background: #8df0c8; color: #090611; text-decoration: none; font-weight: 700;"
  >
    Open Afterparty
  </a>
</p>
<p>If the button does not open, copy this link into your phone browser:</p>
<p>{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email</p>
```

## Plain text template

```text
Afterparty

Use this one-time code in the app:

{{ .Token }}

Or open Afterparty directly:

{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=email
```

## Required dashboard settings

In `Authentication > URL Configuration`, add:

```text
afterparty://auth/callback
```

## Why this template

- `{{ .Token }}` gives the app a code the user can type manually.
- `{{ .TokenHash }}` lets the deep link verify the session without sending the raw code in the URL.
- `{{ .RedirectTo }}` respects the `emailRedirectTo` value the app sends in `signInWithOtp`.

If you keep the default `{{ .ConfirmationURL }}`-only template, some emails will still behave like browser-first links and can fall back to old web URLs such as `http://localhost:3000`.
