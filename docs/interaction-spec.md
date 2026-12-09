# LegalReach Interaction Design Specification

This specification documents the interactive states, state machines, microinteractions, keyboard affordances, error prevention rules, and QA procedures built across LegalReach (`React 19 + Vite 7`, `Redux Toolkit`, `socket.io-client`, `simple-peer`).

---

## 1. Motion, Focus & Interactive State Tokens (`frontend/src/index.css`)

| Token / Rule | Value | Scope |
| :--- | :--- | :--- |
| `--lr-duration-direct` | `150ms` | Direct button hover/press, slot pills, toggles |
| `--lr-duration-panel` | `280ms` | Slide-down cards, panels, dialogs |
| `--lr-duration-toast` | `220ms` | Undo snackbar, notification toasts, typing fade |
| `--lr-ease-standard` | `cubic-bezier(0.22, 1, 0.36, 1)` | Default UI easing |
| `--lr-focus-ring` | `2px solid #166534` (`offset: 2px`) | High-contrast keyboard `:focus-visible` indicator |
| Pressed feedback | `transform: scale(0.97)` | Active enabled buttons (`:active`) |
| Disabled state | `opacity: 0.4; pointer-events: none` | Disabled actions & booked slots |
| Minimum tap target | `44px × 44px` (`.lr-tap-target`) | Icon buttons, mobile controls, snackbar actions |
| Reduced motion | `@media (prefers-reduced-motion: reduce)` | Sets durations to `0.01ms` and removes press transforms |

---

## 2. State Machines (`frontend/src/state/`)

Impossible transitions are explicitly ignored and flagged (`blocked: true`) in pure transition tables tested in `frontend/src/state/stateMachines.test.js` and `backend/tests/stateMachines.test.js`.

### 2.1 Socket Machine (`socketMachine.js`)
- **States:** `connecting` | `online` | `reconnecting` | `offline`
- **Transitions:**
  - `connecting` + `CONNECT_SUCCESS` -> `online` (`hasConnectedOnce = true`, `retries = 0`)
  - `online` + `DISCONNECT` / `CONNECT_ERROR` -> `reconnecting` (`retries = 1`)
  - `reconnecting` + `RECONNECT_ATTEMPT` -> stays `reconnecting` until `retries >= 5`, then transitions to `offline`
  - `reconnecting` / `offline` + `MANUAL_RETRY` -> `connecting` (`retries = 0`)
- **Blocked transitions:** Direct `CONNECT_SUCCESS` from `offline` without `MANUAL_RETRY`.
- **Feedback:** First-connect banner displays `"Waking up the server, this can take ~40s..."`; `reconnecting` shows attempt count `(n/5)` with Retry button; `offline` shows persistent banner with Retry button while queued messages hold cleanly.

### 2.2 Message Machine (`messageMachine.js`)
- **States:** `draft` | `sending` | `sent` | `delivered` | `read` | `failed`
- **Transitions:**
  - `draft` -> `SUBMIT` -> `sending`
  - `sending` -> `ACK_SENT` (`sent`) | `MARK_DELIVERED` (`delivered`) | `MARK_READ` (`read`) | `ACK_FAILED` (`failed`)
  - `sent` -> `MARK_DELIVERED` -> `delivered` -> `MARK_READ` -> `read`
  - `failed` -> `RETRY` -> `sending`
- **Blocked transitions:** Any backwards transition (`read -> delivered`, `read -> sent`, `delivered -> sent`, `sent -> sending`).
- **Tick UI Mapping (`getMessageTickMeta`):**
  - `sending`: Clock icon
  - `sent`: Single grey check
  - `delivered`: Double grey checks
  - `read`: Double green checks (`#3fbf6a`)
  - `failed`: Red clickable `"Failed, tap to retry"` action

### 2.3 Call Machine (`callMachine.js`)
- **States:** `idle` | `calling` | `ringing` | `connected` | `reconnecting` | `ended` | `rejected` | `busy` | `no-answer`
- **Active Call Guard (`isCallActive`):** Blocks `START_CALL` while state is `calling`, `ringing`, `connected`, or `reconnecting` and surfaces `"Call already active"` toast.
- **30s Timeout (`CALL_RING_TIMEOUT_MS = 30000`):** Unanswered ringing call emits missed timeout, transitions to `no-answer`, and persists a `"Missed voice/video call"` item into chat.

---

## 3. Microinteractions Specification

| # | Feature | Trigger | Rules | Feedback | States |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Send message** | `Enter` in composer or Send button click (`Shift+Enter` inserts newline) | Non-empty text or attachment; E2EE encrypts payload; queued if socket offline & flushed on reconnect | Instant optimistic bubble with clock tick; transitions via `message:send` ack -> sent/delivered/read or `"Failed, tap to retry"` | `sending`, `sent`, `delivered`, `read`, `failed` |
| 2 | **Typing indicator** | Keystroke inside composer | Emits `typing { isTyping: true }` on first active keystroke only; resets `1.5s` idle timer to emit `isTyping: false`; clears on peer change/send | Animated fading dots in thread (`TypingIndicator`) + `"typing..."` in header & conversation preview row | `idle`, `typing`, `faded` |
| 3 | **Read receipts** | Opening chat, incoming `message:new`, tab focus (`focus`), or `visibilitychange` | Emits `message:read` **only** when active peer chat is open AND `!document.hidden && document.hasFocus()`; otherwise emits `message:delivered` only | Updates peer's unread count to `0` and turns sender ticks to green double-check | `delivered`, `read` |
| 4 | **Incoming call card** | `call:invite` socket event | Rejects with `call:busy` if already active; plays Web Audio ringtone unless muted; auto-misses after `30s` and logs `"Missed call"` message to thread | Slide-down dark card (`280ms`), pulsing avatar, ringtone mute toggle button, `Accept` & `Decline` (44px+ buttons) | `incoming`, `ringMuted`, `auto-missed`, `accepted`, `declined` |
| 5 | **Call controls** | Click control buttons or `Ctrl/Cmd+Shift+M` | Audio/video track toggle; dynamic `addTrack` on camera enable; periodic WebRTC `getStats()` RTT/packet-loss check | `"Mic off"` / `"Mic on"` toast on mute toggle; live duration timer; signal badge (`HD` / `Fair` / `Weak`); inline permission recovery card offering `"Try Audio Only"` | `calling`, `connecting`, `connected`, `reconnecting`, `permissionRecovery` |
| 6 | **Attach file** | Paperclip picker or drag-and-drop onto composer | Client-side validation before upload: image, PDF, DOC, or DOCX only, max `10 MB`, max 10 files; encrypts bytes client-side (`LRE2`) before upload | Dropzone banner on drag; preview chips with circular SVG progress ring; fix-it inline error (e.g. `"\"scan.pdf\" is 14.2 MB — max allowed size is 10 MB."`) | `idle`, `drag-over`, `uploading`, `error`, `attached` |
| 7 | **Booking slot flow** | Pick mode, pick date on `CalendarPicker`, pick time, click Confirm Booking | Mode (`video`, `audio`, `in-person`) persists in `localStorage`; date triggers `GET /api/appointments/availability/:lawyerId`; blur validation shows fix-it copy | Slot availability skeleton while loading; booked slots disabled (`40%` opacity, `"Booked"`); selected slot has green border; success state offers `"Add to calendar (.ics)"` & dashboard CTA | `idle`, `loadingAvailability`, `slotSelected`, `fieldError`, `submitting`, `success` |
| 8 | **Lawyer search** | Typing keyword/city, changing specialization/sort, clicking pills/chips | `300ms` debounce on typed keyword & city inputs; bidirectional URL query param sync (`?q=&city=&specialization=&sort=`) | Skeleton grid while fetching; live result count; removable filter chips + `"Clear all"`; empty state suggestion; `IntersectionObserver` loading row for `>12` results | `loading`, `results`, `chunkLoading`, `empty`, `error` |

---

## 4. Reversible Actions (5s Undo Snackbar)

All non-destructive / reversible actions bypass blocking `"Are you sure?"` modals and trigger a 5-second bottom Undo snackbar (`ToastContext.showUndo`):
- **Archive / Restore Conversation** (`ChatPage.jsx`, `ChatHeader.jsx`) -> optimistic removal from active list, reverts on Undo or persists via `PUT /api/chat/archive/:peerId`.
- **Delete Own Message** (`ChatPage.jsx`, `MessageBubble.jsx`) -> optimistic removal, restores at original index on Undo or commits `DELETE /api/chat/message/:messageId`.
- **Decline Pending Client Request** (`LawyerDashboard.jsx`) -> optimistic removal from queue, commits `PUT /api/connect/reject/:id` after 5s unless Undo clicked.
- **Cancel / Decline Appointment** (`UserDashboard.jsx`, `LawyerDashboard.jsx`) -> optimistic status update to `cancelled`, restores prior status if Undo clicked within 5s.

---

## 5. Keyboard Shortcuts & Visible Controls

Every keyboard shortcut pairs directly with a visible UI control, documented in the accessible **`ShortcutHelpModal`** (`?` key or header `?` button):
- `Ctrl / Cmd + K` -> Focus search bar (`/chat` conversations or navigates to `/find-lawyers?focusSearch=1` and focuses search input)
- `Arrow Up / Arrow Down` -> Move focus across conversation items in `ConversationList`
- `Enter` -> Send message in `Composer`
- `Shift + Enter` -> Insert newline in `Composer`
- `Ctrl / Cmd + Shift + M` -> Mute/unmute microphone during active voice or video call
- `Esc` -> Close modals, shortcut help, image lightboxes, and `CalendarPicker`
- `?` -> Toggle Keyboard Shortcuts overlay

---

## 6. Manual QA Checklist

Run all six verification passes in Chrome / Edge before releasing:

1. **Two Browsers (Client + Verified Advocate)**
   - [ ] Log in as Client in normal Chrome window and Advocate in Incognito/second browser.
   - [ ] Send encrypted message from Client -> Advocate sees typing indicator in both conversation row and header while Client types, then receives message immediately.
   - [ ] Verify green double ticks appear **only** when Advocate's window is open and focused; switching Advocate to another tab keeps status at grey double ticks (`delivered`) until Advocate refocuses the tab.
   - [ ] Test Voice & Video calls end-to-end: verify matching 8-digit security code, `"Mic off"` toast on mute, ringtone mute button on incoming card, and `"Missed call"` message added after 30s timeout without answering.
2. **Offline Mode**
   - [ ] Open DevTools -> Network -> **Offline** while on `/chat`.
   - [ ] Confirm reconnection banner counts through retries up to 5 attempts, then transitions to persistent **Offline** state with visible **Retry** button.
   - [ ] Send a message while offline -> verify message enters queue (`clock` icon). Restore Online network -> click **Retry** (or auto-reconnect) -> queued message flushes and confirms (`sent`/`delivered`).
   - [ ] Archive a conversation and delete a message -> click **Undo** within 5s to verify full restoration.
3. **Camera / Mic Permission Denied**
   - [ ] In Chrome Site Settings, set **Camera** (or Camera + Microphone) to **Block** for `localhost:5173`.
   - [ ] Initiate a video call from Client -> verify the Camera Blocked guidance card opens with browser step-by-step fix instructions and `"Try Audio Only"` recovery button.
   - [ ] Place an incoming video call to a browser with blocked Camera -> accept call -> confirm graceful `"Switched to audio-only"` toast and active audio session rather than crash.
4. **Slow Network (Network Throttling)**
   - [ ] Throttle Network to **Slow 3G**.
   - [ ] Load `/chat` -> confirm initial cold connection banner shows `"Waking up the server, this can take ~40s..."`.
   - [ ] Drag a `~2 MB` PDF onto composer -> confirm circular SVG progress ring animates smoothly inside chip while uploading.
   - [ ] Navigate to `/lawyer/:id`, select a date -> confirm slot availability skeletons display cleanly while loading and already-booked slots become `disabled` (`"Booked"`).
   - [ ] During active call on throttled network, confirm header signal badge updates to `Fair Signal` or `Weak Signal`.
5. **Keyboard-Only Navigation Run**
   - [ ] Disconnect mouse and press `Tab` from top of `/`, `/find-lawyers`, `/lawyer/:id`, and `/chat`: verify `2px` high-contrast focus ring is visible on every button/link/field, zero keyboard traps.
   - [ ] Press `?` outside inputs -> shortcut help dialog opens; `Esc` closes it.
   - [ ] Press `Ctrl/Cmd + K` -> jumps to Search input immediately.
   - [ ] Use `ArrowDown` / `ArrowUp` in conversation list -> move through peers and press `Enter` to open chat.
   - [ ] While in call, press `Ctrl/Cmd + Shift + M` -> mic toggles mute with `"Mic off"` / `"Mic on"` toast.
6. **`prefers-reduced-motion` Enabled**
   - [ ] Enable `Emulate CSS media feature prefers-reduced-motion: reduce` in DevTools Rendering tab.
   - [ ] Trigger Incoming Call card, Undo snackbar, Shortcut modal, button clicks (`:active`), and search chips -> confirm zero sliding/scaling animations while all functionality and state feedback remain clear.
