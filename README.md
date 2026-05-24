# 🔒 SecureChat — Premium Real-Time E2E Encrypted Chat with MongoDB

SecureChat is a modern, premium, secure real-time messaging application. Originally built as an in-memory application, it has been professionally refactored and upgraded to use a robust **MongoDB Atlas** database architecture via **Mongoose**.

Featuring a clean, modular Express backend and a stunning dark glassmorphic HTML5/CSS3/JS frontend, SecureChat supports real-time multi-channel communication, active user presence states, WhatsApp-style chat list sorting, and actual E2E-encrypted file uploads and downloads.

---

## 🛠️ Enhanced Architecture & New Folder Structure

The application has been restructured from a single-file server into a modern, industry-standard, production-ready directory structure:

```
chat application/
├── config/
│   └── db.js            # MongoDB database connection configuration
├── models/
│   ├── User.js          # Mongoose schema for User credentials, presence, and public keys
│   ├── Message.js       # Mongoose schema for Messages, dynamic emoji reactions, and Base64 files
│   └── Room.js          # Mongoose schema for persistent chat channels (dynamic rooms)
├── routes/
│   └── api.js           # REST API router endpoints (fetch users, rooms, message logs, and unreads)
├── sockets/
│   └── chat.js          # Decoupled Socket.io backend handler managing auth, presence, reading, and DMs
├── .env                 # Secret environment variables (PORT, MongoDB URI)
├── .env.example         # Template of configuration environment variables
├── package.json         # Updated dependencies (mongoose, dotenv)
├── server.js            # Main Express/Socket.io entry point with auto-seeding of rooms/users
├── index.html           # Immersive dark glassmorphism client updated with database syncing
└── README.md            # Complete system documentation
```

---

## ✨ Upgraded Features

### 1. 🗄️ MongoDB Atlas & Mongoose Integration
* **Resilient Connection**: Robust Mongoose database connection in `config/db.js` with auto-reconnect listeners and comprehensive error handling.
* **Mongoose Models**:
  * `User`: Stores display names, bios, E2E public keys, online/offline status, sent message stats, and `lastSeen` timestamps.
  * `Message`: Tracks rooms/DM channels, sender (`from`), recipient (`receiver`), message text, file attachment subdocuments, reactions, and millisecond timestamps.
  * `Room`: Persists dynamially created group rooms (public, private, announcements) across server restarts.
* **Auto-Database Seeding**: On the initial connection, the server automatically populates dynamic rooms (`#general`, `#tech-talk`, `#security`, etc.) and seeds a default developer user `mohit` (`password: "pass123"`) so the app is instantly functional out-of-the-box.

### 2. ⚡ WhatsApp-style Dynamic Sidebar Re-sorting
* **Personal Socket Routing**: When a user connects, their socket is joined to a private room (`user_username`). Direct messages are routed securely and individually to both participants.
* **Real-time Re-sorting**: When a message is sent or received in a room/DM, the client-side cache updates immediately, triggering `renderSidebar()`. The sidebar dynamically sorts by the latest message's timestamp (descending), instantly sliding active chats to the **TOP** of the list.
* **Cached Sidebar Pre-seeding**: Upon user login, high-performance MongoDB aggregation retrieves the latest single message from every conversation the user is active in, seeding the sidebar layout on reload with correct previews and ordering.

### 3. 📎 Encrypted File Uploading & Direct Downloading
* **Local Reading (FileReader)**: File sharing has been upgraded from simulations. Clicking the attachment clip reads files using an HTML5 `FileReader` and parses them into Base64 Data URLs.
* **MongoDB Storage**: The Base64 string is transmitted via Socket.io and saved inside the `url` property of the `fileData` schema inside the MongoDB message record (supporting files up to 15MB).
* **Direct Browser Downloading**: The recipient receives the file attachment message containing the Base64 URL. Clicking the "Download" button triggers a direct browser download (`a href="..." download`) of the actual file!

### 4. 🟢 Live Status & Last Seen Indicators
* **Real-time Status Syncing**: Users can change their status (*Online, Away, Busy, Invisible*) inside settings. This immediately updates MongoDB and broadcasts updated states globally.
* **Offline Last Seen**: When a user disconnects, their status changes to `offline` and `lastSeen` is set to `Date.now()`. Sidebar lists and user profile cards dynamically display friendly timestamps (e.g. `Offline (last seen 5m ago)` or `Offline (last seen May 24, 10:42 AM)`).

### 5. 📩 Real-Time Unread Counts & Read Receipts
* **Initial Sync**: Unread DM counts are retrieved from MongoDB on login and render as active badge indicators on the sidebar.
* **Live Updates**: Unread counts increment dynamically in the sidebar if messages arrive in non-active chats.
* **Read Receipts**: Clicking a DM conversation joins the room and marks all messages in MongoDB received from that user as `read`. A `messages-read` socket event is sent, immediately turning the sender's checkmarks blue (`✓✓`).

---

## 🚀 Getting Started

### Prerequisites

* Ensure you have [Node.js](https://nodejs.org) installed on your machine.
* A running local MongoDB instance or a cloud-hosted MongoDB Atlas Cluster.

### 1. Install Dependencies
Install Mongoose, Dotenv, and other required node modules:
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file at the root of the project (we have already created a pre-configured `.env` for you for local testing):
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/securechat
```
*To use MongoDB Atlas Cloud, simply replace the `MONGODB_URI` string with your Atlas connection URI.*

### 3. Launch the Server
To boot up the SecureChat real-time socket server, run:
```bash
npm start
```
The server will establish a connection to your MongoDB database, perform seeder checks, and listen at:
👉 **[http://localhost:5000](http://localhost:5000)**

---

## 🔑 Default Seeded Account

You can immediately log in and test with the seeded account:
* **Username**: `mohit`
* **Password**: `pass123`

Open multiple normal or incognito browser tabs to register custom usernames and test real-time group conversations and direct messages with immediate re-sorting, file downloads, last seen timestamps, and push notifications!
