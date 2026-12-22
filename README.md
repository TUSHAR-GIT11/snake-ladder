# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Server-authoritative games and coin rewards

Apply these migrations to the Supabase project in order using your normal migration workflow.
They are generated SQL; this repository task does not execute them:

1. `supabase/migrations/20261219120000_save_match_results.sql`
2. `supabase/migrations/20261219170000_coin_economy.sql`
3. `supabase/migrations/20261219173000_disable_unverified_coin_rewards.sql`
4. `supabase/migrations/20261219174500_server_authoritative_coin_games.sql`

The final migration adds private server-game state tables and RPCs for AI and authenticated
2–4-player online games. The database generates dice, validates turns and board moves, records
the completed result, and settles rewards atomically. Room creation costs 30 coins and is
idempotent; joining is free. The server requires at least 30 coins to create a room and 50 coins
to start an AI match. Room cancellation has no refund. Ledger entries use positive amounts and
only `EARN`/`SPEND`.

The migration reuses `user_wallets`, `coin_transactions`, `games`, and `game_players`; it does
not recreate or alter wallet columns or the signup-bonus trigger. It updates only the `games`
`game_mode` check constraint to allow `online` alongside `ai` and `friends`, preserving other
`games` constraints. Keep the existing signup bonus (+100) enabled. The old client-submitted AI
result path is restricted; local Friends mode and its match history remain available, but those
local standings are client reported and never qualify for coin rewards. Authoritative online
results are stored with `game_mode = 'online'`; the room ledger and server match ID remain
authoritative for online settlement.

Rewards supported by the server are AI win +150, AI loss -50, and online placement rewards:

| Players | 1st | 2nd | 3rd | 4th |
| --- | ---: | ---: | ---: | ---: |
| 2 | +200 | +50 | — | — |
| 3 | +200 | +100 | +25 | — |
| 4 | +200 | +100 | +50 | +25 |

AI draws have no agreed adjudication rule and remain unsupported; no draw reward is issued.
Refunds remain disabled. The implementation uses polling for server-game synchronization.
The final migration automatically adds `user_wallets` to the standard `supabase_realtime`
publication when that publication exists and the table is not already included. Wallet balances
also use polling as a fallback when the Realtime subscription is unavailable. Retain row-level
security that lets each user read only their own wallet.

## Referral system

Apply `supabase/migrations/20261221181500_referral_system.sql`,
`supabase/migrations/20261221185000_referral_codes_5_chars.sql`, and
`supabase/migrations/20261222100000_repair_referral_rpc_functions.sql` through the normal
Supabase migration workflow after the existing wallet and coin-transaction tables are available.
These migrations backfill referral codes for existing accounts, generate a code for new accounts,
associates an optional signup code, convert codes to 5 characters, and recreate the RPC functions
used by the app. The app validates codes before signup; the database also rejects invalid and
self-referrals.

Referral rewards are settled by the authenticated `complete_my_referral` RPC after the referred
user confirms their account. It locks both existing wallet rows, credits the referrer 100 coins
and the new user 50 coins, writes both ledger entries, and marks the referral successful in one
transaction. Ensure the existing account-provisioning flow creates a `user_wallets` row for each
user; the RPC fails atomically and reports an error if either wallet is unavailable. The migration
is generated but has not been executed as part of this task.

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Styling with NativeWind

Use Tailwind utility classes with `className` on React Native components instead of writing
component-specific CSS:

```tsx
<View className="flex-1 items-center justify-center bg-slate-950">
  <Text className="text-xl font-bold text-white">Hello</Text>
</View>
```

Classes in `src/` are scanned by `tailwind.config.js`. The `src/global.css` import is required to
build the utilities; keep component styling in `className` where possible.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
