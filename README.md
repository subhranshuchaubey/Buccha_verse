# Buccha Verse — Our Little World

An anime-inspired, two-person winter carnival. Each person opens the same room link on their own device. Supabase Realtime synchronises presence, movement, location/activity, chat and quiz votes.

## What is included
- Private room code in the URL (`?room=...`)
- Live player presence and movement (WASD / arrows / touch controls)
- Live chat
- Shared carnival destinations
- A tiny couples poll
- Mobile-friendly layout

## Important: make it truly multiplayer
This project needs a Supabase project and a public deployment. A local preview is not a shareable multiplayer website.

### 1. Create the realtime backend (free tier is generally enough)
1. Create a project at https://supabase.com/dashboard
2. Open Project Settings → API.
3. Copy the Project URL and the `anon` / publishable key.
4. In the project dashboard, open Database → Replication (or Project Settings → Realtime) and ensure Realtime is enabled for Broadcast and Presence. This app uses private room names but currently public channel access; only share the room URL with the intended person.

### 2. Configure
Copy `.env.example` to `.env` and fill in:
```
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```
Never put a Supabase `service_role` key in this frontend.

### 3. Run locally
```
npm install
npm run dev
```
Open the local URL on your computer. Two browser tabs can test the same room, but a remote girlfriend needs the deployed URL.

### 4. Publish and create the invitation link
1. Push this folder to a private or public GitHub repository.
2. Import the repository into https://vercel.com/new (or Netlify).
3. Add the two `VITE_SUPABASE_...` environment variables in the hosting dashboard.
4. Deploy.
5. Open the deployed site, enter your name, and tap **Invite my person**. It copies a link like `https://your-site.example/?room=ABC1234`.
6. Send that exact link to your girlfriend. She enters her name and joins the same room.

## Current limitations / honest notes
- The room code is an unguessable-ish short identifier, not authentication. Do not use it for sensitive conversations.
- Chat is live only while both participants are connected; no message history is stored.
- The player sprites are emoji placeholders in an anime-inspired winter scene, not custom animated character art.
- Realtime requires the Supabase URL/key and deployment steps above. No public invitation URL is created until you deploy it.
