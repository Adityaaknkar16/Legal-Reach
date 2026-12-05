# LegalReach — Real-Time Legal Consultation Platform

LegalReach connects verified lawyers with clients through end-to-end encrypted real-time chat, case document management, appointment scheduling, and peer-to-peer WebRTC audio/video consultations.

## Tech Stack

- **Frontend**: React 19, Vite 7, Redux Toolkit, React Router v7, Axios, `socket.io-client`, `simple-peer` (`simple-peer/simplepeer.min.js`), `crypto-js`, `lucide-react`
- **Backend**: Node.js (ESM), Express 5, Socket.io 4, Mongoose 9, JWT, `bcryptjs`, `helmet`, `express-rate-limit`, `zod`, `multer`, Cloudinary, Nodemailer
- **Database**: MongoDB Atlas
- **Testing & CI**: Jest 29 (`--experimental-vm-modules`), `mongodb-memory-server`, `socket.io-client`, ESLint, GitHub Actions

---

## System Architecture

```mermaid
flowchart LR
    C1["Client Browser (React 19 + Redux + simple-peer)"]
    C2["Lawyer Browser (React 19 + Redux + simple-peer)"]
    API["Express 5 REST API (Helmet + Rate Limit + Zod)"]
    SIO["Socket.io Server (JWT Auth + Presence + Chat + Signaling)"]
    DB["MongoDB Atlas (Users, Messages, Calls, Appointments)"]
    CLD["Cloudinary (Images, PDFs, Docs, Voice Notes)"]
    ICE["STUN / TURN Servers (NAT Traversal)"]

    C1 <-- "HTTPS REST" --> API
    C2 <-- "HTTPS REST" --> API
    C1 <-- "WSS Socket.io" --> SIO
    C2 <-- "WSS Socket.io" --> SIO
    API --> DB
    SIO --> DB
    API --> CLD
    C1 -. "P2P WebRTC Media via ICE" .-> ICE
    C2 -. "P2P WebRTC Media via ICE" .-> ICE
    C1 <== "Encrypted Audio / Video Stream" ==> C2
```

---

## Real-Time Socket.io Protocol

All socket connections require a valid JWT token passed via `socket.handshake.auth.token` (or `Authorization: Bearer <token>`). Every authenticated user automatically joins the private room `user:<userId>`. Chat and call signaling are authorized only between peers sharing an accepted connection request, non-cancelled appointment, or existing message history.

### Client -> Server Events

| Event | Payload | Acknowledgement | Behavior |
| :--- | :--- | :--- | :--- |
| `message:send` | `{ to, text, type, attachments?, audioUrl?, duration?, stats?, appointmentData?, callData?, isE2EE?, tempId? }` | `{ ok, message?, error? }` | Rate-limited (20 msgs/10s), validates attachments (max 10 files, 10 MB), sanitizes text, persists to MongoDB, emits `message:new` to receiver. |
| `message:delivered` | `{ messageId }` | `{ ok, error? }` | Marks `sent` message as `delivered` and notifies sender via `message:delivered`. |
| `message:read` | `{ conversationId, peerId? }` | `{ ok, error? }` | Marks unread messages from `peerId` as `read` and notifies sender via `message:read`. |
| `typing` | `{ to, isTyping }` | `{ ok, error? }` | Emits `typing` indicator (`{ from, isTyping }`) to authorized recipient. |
| `call:invite` | `{ to, callType, offer, roomId? }` | `{ ok, roomId?, reason?, error? }` | Rejects if receiver is `offline` or `busy`; otherwise creates `Call` log (`ongoing`) and forwards WebRTC SDP `offer` to `user:<to>`. |
| `call:answer` | `{ to, answer, roomId }` | `{ ok, error? }` | Updates `Call.startTime` and forwards WebRTC SDP `answer` to caller. |
| `call:ice` | `{ to, candidate, roomId }` | `{ ok, error? }` | Relays trickle ICE candidates between peers. |
| `call:reject` | `{ to, roomId, reason }` | `{ ok, error? }` | Marks `Call` record as `declined` or `missed`, creates a `call` log `Message` in chat, and notifies caller. |
| `call:busy` | `{ to, roomId }` | `{ ok, error? }` | Clears call session and notifies caller that peer is busy. |
| `call:end` | `{ to?, roomId?, status? }` | `{ ok, error? }` | Finalizes `Call` record (`completed` / `missed`), calculates duration, saves chat call-log message, and notifies peer. |

### Server -> Client Events

| Event | Payload | Purpose |
| :--- | :--- | :--- |
| `presence:list` | `string[]` | Initial list of online user IDs sent on connect. |
| `presence` | `{ userId, online, lastSeen? }` | Broadcast online/offline transitions and persisted `lastSeen` timestamp. |
| `message:new` | `Message` (`{ _id, conversationId, senderId, senderName, receiver, type, text, attachments, callData, status, createdAt, tempId? }`) | Real-time message or call-log entry. |
| `message:delivered` | `{ messageId, conversationId }` | Updates sent single tick to delivered double tick. |
| `message:read` | `{ conversationId, readerId }` | Updates messages to green double tick (read). |
| `typing` | `{ from, isTyping }` | Shows/hides typing dots in active chat and conversation preview. |
| `call:invite` | `{ from, callerName, callType, offer, roomId }` | Triggers `IncomingCallModal` (Accept/Decline, ringtone, 30s timeout). |
| `call:answer` | `{ from, answer, roomId }` | Passes SDP answer to caller's `simple-peer` instance. |
| `call:ice` | `{ from, candidate, roomId }` | Feeds remote ICE candidate into `simple-peer`. |
| `call:reject` | `{ from, roomId, reason }` | Stops ringing on caller side with declined/no-answer notice. |
| `call:busy` | `{ from, roomId }` | Displays busy notice when callee is already in another call. |
| `call:end` | `{ from, roomId, status }` | Tears down peer connection and stops media tracks when peer disconnects or hangs up. |

---

## REST API Endpoints (Chat, Health & Calls)

- `GET /health` — Health check (`{ status: "ok", uptime, timestamp }`)
- `GET /api/chat/conversations` — Returns authorized conversation list with peer presence, `lastSeen`, `lastMessage`, and `unreadCount`
- `GET /api/chat/:conversationId?cursor=<iso>&limit=30` — Cursor-paginated message history (`newest first` with `nextCursor` & `hasMore`)
- `POST /api/chat/upload` — Uploads image/PDF/DOC/DOCX/audio attachments (10 MB max) to Cloudinary
- `GET /api/calls/history` & `GET /api/calls/stats` — Call history logs and statistics from the `Call` model
- `POST /api/auth/*` — Rate-limited (`25` req / 15 min) and Zod-validated auth endpoints (`/register`, `/verify-otp`, `/resend-otp`, `/login`, `/forgot-password`, `/reset-password`)

---

## Local Setup

### 1. Prerequisites
- Node.js `>= 20`
- MongoDB Atlas connection string (or local MongoDB)
- Cloudinary account (for attachments & document uploads)
- Gmail App Password or SMTP credentials (for OTP emails)

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
# Fill in MONGO_URI, JWT_SECRET, CLIENT_URL, Cloudinary, and Email values
npm install
npm run dev
```

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env
# Verify VITE_API_URL and VITE_SOCKET_URL match your backend URL
npm install
npm run dev
```

### 4. Running Tests & Lint

```bash
# Backend Jest + Socket.io integration tests (in-memory MongoDB)
cd backend
npm test

# Frontend ESLint & production build check
cd frontend
npm run lint
npm run build
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `MONGO_URI` | MongoDB Atlas connection URI | `mongodb+srv://...` |
| `PORT` | HTTP/Socket.io server port | `3000` |
| `CLIENT_URL` | Allowed CORS frontend origin(s), comma-separated | `http://localhost:5173` |
| `JWT_SECRET` | Secret key for signing/verifying JWT tokens | `strong_random_secret` |
| `DATA_ENCRYPTION_KEY` | 32-byte key for server-side field encryption | `32_char_secret` |
| `EMAIL_USER` | SMTP / Gmail sender address | `app@example.com` |
| `EMAIL_PASS` | Gmail App Password | `xxxx_xxxx_xxxx_xxxx` |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | `your_cloud_name` |
| `CLOUDINARY_API_KEY` | Cloudinary API key | `your_api_key` |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | `your_api_secret` |
| `ADMIN_EMAIL` | Seeded system admin email | `admin@legalreach.com` |
| `ADMIN_PASSWORD` | Seeded admin password (change in production) | `strong_admin_password` |

### Frontend (`frontend/.env`)

| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_URL` | Backend REST base URL | `http://localhost:3000` |
| `VITE_SOCKET_URL` | Backend Socket.io server URL | `http://localhost:3000` |
| `VITE_E2EE_SECRET` | Client-side chat room encryption secret | `your_e2ee_secret` |
| `VITE_TURN_URL` | Optional TURN server URL (`turn:...` or `turns:...`) | `turn:global.relay.metered.ca:80` |
| `VITE_TURN_USERNAME` | Optional TURN username | `...` |
| `VITE_TURN_CREDENTIAL` | Optional TURN password/credential | `...` |

---

## Setting Up a Free TURN Server (WebRTC)

Public STUN servers (`stun:stun.l.google.com:19302`, enabled by default) discover public IP mappings, but WebRTC calls between users behind symmetric NATs, strict corporate firewalls, or mobile carrier CGNAT require a **TURN relay server**:

1. **Metered OpenRelay (Free Tier)**: Create a free account at `https://www.metered.ca/tools/openrelay/`, create an API key, and fetch TURN credentials (`turns:...` / `turn:...`) from your dashboard.
2. **Cloudflare Calls TURN**: Enable TURN in the Cloudflare Dashboard under Calls -> TURN Keys (generates `turn:turn.cloudflare.com:3478` credentials with generous free monthly traffic).
3. **Twilio Network Traversal**: Offers a pay-as-you-go / trial STUN+TURN token API suitable for production fallbacks.

Add the credentials to `frontend/.env` (and your Vercel project environment variables):

```env
VITE_TURN_URL=turn:global.relay.metered.ca:80
VITE_TURN_USERNAME=your_turn_username
VITE_TURN_CREDENTIAL=your_turn_credential
```

---

## Deployment Guide (MongoDB Atlas + Render + Vercel)

### 1. MongoDB Atlas
1. Create a free M0 cluster in MongoDB Atlas.
2. Create a database user with Read/Write permissions.
3. Under **Network Access**, allow connections from your Render outbound IPs (or `0.0.0.0/0` with strong credentials + TLS).
4. Copy the SRV connection string into `MONGO_URI`.

### 2. Backend on Render
1. Create a new **Web Service** in Render connected to your GitHub repo.
2. Configure:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
3. Add all backend environment variables (`MONGO_URI`, `JWT_SECRET`, `DATA_ENCRYPTION_KEY`, `CLOUDINARY_*`, `EMAIL_*`, `ADMIN_*`), and set `CLIENT_URL` to your deployed Vercel URL (e.g. `https://legalreach.vercel.app`).
4. Note: Render free tier spins down after inactivity (~50s cold start). The LegalReach chat header automatically shows a reconnecting banner while waiting up to 60s for the socket handshake.

### 3. Frontend on Vercel
1. Import the repository in Vercel and set **Root Directory** to `frontend`.
2. **Framework Preset**: Vite (`Build Command`: `npm run build`, `Output Directory`: `dist`).
3. Add environment variables in Vercel Project Settings:
   - `VITE_API_URL=https://your-render-service.onrender.com`
   - `VITE_SOCKET_URL=https://your-render-service.onrender.com`
   - `VITE_E2EE_SECRET=<matching secret>`
   - `VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL` (recommended for mobile/corporate calls)
4. Ensure SPA routing fallback is configured on Vercel (`rewrites: [{ "source": "/(.*)", "destination": "/index.html" }]` in `frontend/vercel.json`) so refreshing `/chat` or `/login` never returns a 404.
