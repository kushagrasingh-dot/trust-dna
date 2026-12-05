# TRUST DNA

**Don't trust the message, verify the person.**

TRUST DNA is a family identity-verification platform. Scammers fake phone numbers, clone voices and pose as relatives asking for urgent money. TRUST DNA gives families a private space to pause and check who is really on the other end.

**Live demo:** (paste your netlify.app link here)

> The source code is in the [`trust-dna-source 2`](./trust-dna-source%202) folder.

## Features

- **Landing page** explaining the problem and the product
- **Registration, login and logout** using Supabase Auth
- **Family spaces** with a unique invitation code for joining
- **Family dashboard** showing members and verification activity
- **Trust Handshake**: one member sends a verification request to another registered member
- **Approve or reject**: only the intended recipient can respond, after signing in
- **Instant result** shown to the requester
- **Five-minute expiry** on every request
- **Activity history** of requests, approvals, rejections and expirations
- **Message Check**: flags suspicious language such as urgency, OTP or money requests and new-number claims

## Security

- Supabase Auth and a persistent Postgres database
- Row Level Security, so families only see their own data
- Authorization enforced in the database: only the intended recipient can approve or reject a request
- Self-approval is blocked
- Only Supabase's public (publishable) key is used in the frontend. No secret or service_role keys are in this repository.

## Tech stack

React, Vite, Supabase (Postgres, Auth, Row Level Security), Netlify

## Run locally

1. Install Node.js, then open a terminal in the `trust-dna-source 2` folder.
2. Install dependencies: `npm install`
3. Copy `.env.production` to `.env` and set your own Supabase project URL and publishable key.
4. Apply the SQL files in `supabase/migrations` to your Supabase project, in order.
5. Start the app: `npm run dev`
6. Build for production: `npm run build`

## Tests

The `tests` folder contains the Message Check tests and the authorization and expiry checks.

## Limitations

TRUST DNA does not claim to detect all fraud.

- An approval shows that someone signed in to that account and said yes. It cannot detect a stolen password, an unlocked phone or someone being forced.
- Message Check is heuristic. It matches known warning phrases, runs in the browser, does not store messages, and is not proof of fraud.
- Not built yet: password reset, push notifications (the recipient needs the app open), two-factor login and regional languages.

## Roadmap

Family alerts when a request is rejected, a two-person check for large requests, Hindi and Marathi support, and push notifications.

## AI disclosure

This project was built with help from an AI assistant (Claude). (Edit or remove this line to match your hackathon's rules.)
