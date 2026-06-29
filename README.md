# ✦ NotaLux — Premium Sticky Note To-Do App

Elegant productivity for the thoughtful mind.

---

## 🚀 Quick Start

### 1. Install dependencies

```bash
cd notalux
npm install
```

### 2. Start the server

```bash
npm start
```

Or with auto-reload during development:

```bash
npm run dev
```

### 3. Open in browser

```
http://localhost:3000
```

---

## 📁 Project Structure

```
notalux/
├── server.js              ← Express server entry point
├── package.json
├── data/                  ← Auto-created JSON database
│   ├── users.json
│   ├── notes.json
│   └── tasks.json
├── models/
│   └── db.js              ← JSON file storage layer
├── middleware/
│   └── auth.js            ← JWT authentication middleware
├── routes/
│   ├── auth.js            ← POST /login, POST /signup
│   ├── notes.js           ← CRUD /notes
│   ├── tasks.js           ← CRUD /tasks
│   └── users.js           ← Profile, password, account
└── public/                ← Frontend (served as static)
    ├── index.html         ← Landing page with splash screen
    ├── login.html
    ├── signup.html
    ├── dashboard.html
    ├── sticky-notes.html
    ├── reminders.html
    ├── profile.html
    ├── about.html
    ├── contact.html
    ├── css/
    │   ├── style.css      ← Global styles, splash, navbar
    │   ├── dashboard.css  ← App layout, notes, tasks
    │   └── auth.css       ← Login / signup pages
    └── js/
        ├── script.js      ← Splash screen, home page
        ├── auth.js        ← Login / signup forms
        ├── dashboard.js   ← Main app logic
        ├── stickynotes.js ← Notes page
        └── reminders.js   ← Reminders page
```

---

## 🔌 API Endpoints

| Method | Route               | Description              |
|--------|---------------------|--------------------------|
| POST   | /signup             | Create account           |
| POST   | /login              | Login, get JWT           |
| GET    | /notes              | Get all user's notes     |
| POST   | /notes              | Create note collection   |
| PUT    | /notes/:id          | Update note              |
| DELETE | /notes/:id          | Delete note + tasks      |
| GET    | /tasks              | Get all user's tasks     |
| POST   | /tasks              | Create task in a note    |
| PUT    | /tasks/:id          | Update / complete task   |
| DELETE | /tasks/:id          | Delete task              |
| GET    | /users/me           | Get profile              |
| PUT    | /users/profile      | Update name / email      |
| PUT    | /users/password     | Change password          |
| DELETE | /users/account      | Delete account           |

---

## 🎨 Design System

| Token       | Value     |
|-------------|-----------|
| Sage Green  | #A8B5A2   |
| Warm Beige  | #F5EFE6   |
| Baby Pink   | #F6D6D8   |
| Rose Gold   | #D8A48F   |
| Charcoal    | #2E2E2E   |

Fonts: **Playfair Display** (headings) · **Poppins** (UI) · **Fira Sans** (body)

---

## 🔐 Security

- Passwords hashed with **bcryptjs** (12 rounds)
- **JWT** tokens valid for 30 days
- Each user can only access their own data
- Authorization checked on every protected route

---

## 🌱 Data Storage

Data is stored as JSON files in `/data/`. No database setup required.
To switch to MongoDB, replace `models/db.js` with Mongoose models — routes stay identical.

---

© 2025 NotaLux · Crafted with elegance.
