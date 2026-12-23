# RideX

RideX runs the web app and backend together in Next.js. Prisma stores accounts, sessions, driver profiles, rides, locations, payment receipts, and reviews in PostgreSQL.

## Local setup

Use Node 24, pnpm 10 and Docker Compose. With Docker running, execute these commands from the project root.

```sh
nvm use
npx --yes pnpm@10 install --frozen-lockfile
npm run db:setup
npm run dev -- --hostname 127.0.0.1
```

Open [RideX](http://127.0.0.1:3000) and [check database health](http://127.0.0.1:3000/api/health). Use the same host throughout your session. Cookies for localhost and 127.0.0.1 are separate.

The setup script generates a private local `.env` if missing, starts PostgreSQL 16 on loopback port 55432, applies migrations and generates the Prisma client. Keep that file with its database password. Run `docker compose stop db` to stop PostgreSQL while keeping the data, and `docker compose up -d --wait db` to restart.

Use a fresh local database. Review existing migrations before pointing Prisma at any other database. In particular, the 20261130 migration replaces the legacy carpool Ride table. Existing plaintext or unknown legacy password values cannot authenticate. No data import or legacy password recovery is performed.

## Try a trip

1. Create an email account at [/signup](http://127.0.0.1:3000/signup) or connect a message-signing Solana wallet. Signing a wallet link challenge attaches that wallet to the current account. A wallet already attached to another account cannot be linked.
2. Visit [/book](http://127.0.0.1:3000/book). Use addresses or coordinates such as `37.788, -122.407` and `37.765, -122.426`. Address lookups use OpenStreetMap Nominatim from the browser. Coordinates work without a geocoder. Fares use straight-line distance, and ETAs are estimates.
3. Open [/driver](http://127.0.0.1:3000/driver) in a separate browser profile with a different wallet. Register a car, go online, accept the ride and advance it through arrival, start and completion. Location updates require browser permission.
4. Follow the ride on [/tracking](http://127.0.0.1:3000/tracking). Rider and driver views poll every four and five seconds respectively. The rider can cancel up to the start of the trip.
5. After completion the rider can approve the fare in their linked wallet. The local default uses **Solana devnet** with test SOL. The destination is the assigned driver unless a treasury is configured. Check the recipient before signing. No private keys are stored by RideX.
6. Open [/rides](http://127.0.0.1:3000/rides) to revisit the trip, pay an outstanding fare, see the explorer receipt or rate the driver.

## API

Send JSON for writes. Authentication uses a seven-day HTTP-only cookie. Sessions are revoked in the database on logout.

| Endpoint under /api | Method | Purpose |
| --- | --- | --- |
| /health | GET | Database readiness |
| /auth/signup, /auth/login | POST | Email and password authentication, plus name for signup |
| /auth/nonce, /auth/verify | POST | Single-use wallet challenge and signed response |
| /auth/me, /auth/logout | GET, POST respectively | Current rider and sign out |
| /drivers, /drivers/me | POST, GET respectively | Register or edit car, fetch driver and current trip |
| /drivers/me/availability | PATCH | Go online or offline |
| /rides/quote | POST | Fare in lamports for the selected type and coordinates |
| /rides | POST, GET | Request a ride or list trips using the optional after cursor |
| /rides/open | GET | Unassigned requests for available drivers |
| /rides/:id | GET | Rider or assigned driver trip details |
| /rides/:id/status | PATCH | Claim, advance or cancel |
| /rides/:id/track | POST, GET | Assigned driver location and latest 500 points |
| /rides/:id/pay | POST | Verify the transaction signature, payer, amount, recipient and ride memo |
| /rides/:id/rate | POST | One rating and optional private feedback per completed ride |

## Verification

```sh
npm run typecheck
npm test
npm run test:api
```

The API checks require the local app and Docker database. They create temporary accounts, race two drivers for one request, check permissions and clean up their own records. They do not transfer SOL. Run `npm run build` with the development server stopped because both use the same Next.js output directory.

## Deployment boundaries

This is a local development backend. Open requests are shared with available registered drivers without geographic matching or identity vetting. Use test locations. Payment is voluntary at drop-off with no escrow, automatic collection or treasury-to-driver payout. Retry confirmation reuses the submitted signature on the same browser. A custom RPC requires an explicit treasury. Do not enable real fares without reviewing the network and settlement policy. Before a public launch, add driver verification, location retention controls, abuse protection, email verification and account recovery.
