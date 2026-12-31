# Buccha Verse — setup and publish

This is the source project for a two-person romantic winter date game. It uses Supabase Realtime Presence and Broadcast so both players can see movement and send messages/activities.

## 1. Create the realtime backend
1. Create a free project at https://supabase.com/dashboard.
2. Open **Project Settings → API**.
3. Copy the Project URL and the anon/public key.
4. In the project root, create a file named `.env` with:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

The game uses Realtime channels only; it does not create database tables. Keep the anon key public as intended by Supabase, and never put a service-role key in the browser.

## 2. Run locally
Install Node.js 20+, then run:

```bash
npm install
npm run dev
```

Open the local URL Vite prints. Buccha chooses **Enter as Buccha ♡** to create the room; Bubba opens the copied room URL on another device and taps **Join as Bubba**. Character names are predefined and cannot be edited. Both devices must use the same deployed app URL and environment variables.

## 3. Publish a shareable link
1. Push this folder to a private or public GitHub repository.
2. Import it at https://vercel.com/new (or deploy with Netlify).
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the hosting project's Environment Variables.
4. Deploy. Send the deployed URL with `?room=ROOMCODE` to your girlfriend.

## Notes
- The room code is an invitation identifier, not strong authentication. Share it only with the intended person.
- This starter includes shared character movement, presence, text notes and romantic activity prompts. It does not include voice/video calling or persistent chat history.
- To add a custom couple avatar, replace the emoji avatar rendering in `src.js` with your own licensed artwork.
