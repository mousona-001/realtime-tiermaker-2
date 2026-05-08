# Realtime Tiermaker

A socially collaborative, real-time tier-list making application. Built with React, Vite, TailwindCSS, and InsForge (PostgreSQL + Realtime WebSockets).

![Tiermaker Demo](https://mqf5q2rb.insforge.site/favicon.ico) *Add a screenshot here!*

## 🚀 Live Demo
**Play with the live application here:** [https://mqf5q2rb.insforge.site](https://mqf5q2rb.insforge.site)

---

## 📖 Project Overview
Realtime Tiermaker transforms the traditional static tier list experience into a live multiplayer event.
Users can join public "Playgrounds", vote on items by dragging and dropping them into tiers (S, A, B, C, D, F), and instantly watch the **Global Consensus** evolve as the community votes.

## ✨ Features
* **Multiplayer Voting:** Drag-and-drop items into tiers using `@dnd-kit/core`.
* **Live Global Consensus:** An aggregation engine averages votes and assigns a global tier to items in real-time.
* **Live Activity Feed:** A scrolling right-sidebar shows exactly who is voting and joining instantly.
* **Anonymous Avatars:** Users are automatically assigned fun random identities (e.g. "Silent Tiger", "Cosmic Falcon").
* **Admin Analytics Dashboard:** A dedicated backend view for playground creation, link generation, and live leaderboard monitoring.
* **Public Directory:** A search-enabled homepage to browse active playgrounds.

## 🏗 Architecture Highlights
This project leverages **InsForge** as a Backend-as-a-Service (BaaS) for its core infrastructure:
* **PostgreSQL + RLS:** All relational data (playgrounds, items, votes, activities) is securely stored and protected via Row Level Security.
* **Realtime WebSocket Sync:** The UI subscribes to custom `ACTIVITY` channels and PostgreSQL mutation events (`ITEM_UPDATED`) to instantly push state changes to clients without polling.
* **Optimistic UI Updates:** Drag-and-drop actions immediately update the local React state while asynchronously syncing with the database, ensuring zero-latency feel.
* **Aggregation Engine:** Database triggers automatically compute `average_score` and `vote_count` when a vote is cast, broadcasting the aggregate result back to the frontend.

## 🛠 Tech Stack
* **Frontend:** React 18, Vite, TypeScript
* **Styling:** TailwindCSS 3.4
* **Icons:** Lucide React
* **Drag-and-Drop:** `@dnd-kit/core`
* **Backend:** InsForge (PostgreSQL, Auth, Realtime)
* **Routing:** React Router DOM

---

## 💻 Setup Instructions

### 1. Clone the repository
```bash
git clone https://github.com/your-username/realtime-tiermaker.git
cd realtime-tiermaker
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy the `.env.example` file to create a local `.env.local` file:
```bash
cp .env.example .env.local
```
Then, add your InsForge API URL and Anonymous Key:
```env
VITE_INSFORGE_BASE_URL=https://your-project-id.region.insforge.app
VITE_INSFORGE_ANON_KEY=your-anon-key-here
```

### 4. Run the Development Server
```bash
npm run dev
```
Navigate to `http://localhost:5173` in your browser.

---

## 🔮 Future Roadmap
* **Custom User Profiles:** Allow users to set their own display names and avatars instead of using random identities.
* **Tier Weight Customization:** Allow admins to define custom tier systems (e.g., 1-10 scale) per playground.
* **Comment Threads:** Allow users to discuss specific items within a playground.
* **Private Playgrounds:** Invite-only tier lists with generated access codes.

## 📜 License
MIT License. Feel free to use and modify for your own projects!
