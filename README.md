<p align="center">
  <img src="./brand/kitabloom-final-brand-logo.jpg" alt="Kitabloom — Free E-Library" width="280" />
</p>

<h1 align="center">Kitabloom</h1>

<p align="center">
  <strong>A free English e-library web application where stories and knowledge bloom.</strong><br />
  Built for fiction lovers, self-help readers, and young learners.
</p>

---

## Overview

**Kitabloom** is a free online English e-library built on the **MERN stack** with **Progressive Web App (PWA)** offline reading support. It spans 14 curated categories—Fiction, Education & Textbooks, Technology & Computer Science, Science & Mathematics, History & Politics, Psychology & Philosophy, Business & Economics, Health & Wellness, Religion & Spirituality, Travel & Geography, Mystery & Thriller, Science Fiction & Fantasy, Children & Young Adult, and Arts, Literature & Poetry—plus a safe Kids Corner in one distraction-free reading platform.

---

## Core Features

- **Hybrid English Book Catalog:** Combines curated English Public Domain APIs (*Gutendex* / *Open Library*) with Admin-curated PDF & EPUB links (`direct_url`).
- **Built-in Web Reader (PDF & EPUB):**
  - **Light**, **Sepia**, and **Dark** reading modes.
  - **CORS-Safe Streaming Proxy:** Streams external PDF/EPUB URLs through an SSRF-guarded `/api/v1/books/:id/file.:ext` range proxy so external books load and cache offline reliably.
  - **Reading Tools:** Text highlighting, personal notes, page bookmarks, font/zoom controls, and cross-device reading progress sync.
  - **Read-Aloud (Text-to-Speech):** Browser-native English speech synthesis (`en-US`) with speed controls.
  - **Local File Preview Fallback:** Open local `.pdf` or `.epub` files directly in the browser reader when no remote URL is attached.
- **Frictionless Discovery & 2-Page Preview:** Curated home shelves (*Trending*, *Recently Added*, *Kids Corner*), an *Explore by Category* grid with live counts across all 14 categories, filterable Browse page (Grid & List views), and a live **2-page guest preview** inside the reader before a free account sign-up wall (Email/Password or Google OAuth).
- **Personal Library:** Built-in shelves (`Currently Reading`, `Want to Read`, `Favorites`, `Completed`) plus a centralized Bookmarks & Notes dashboard.
- **Kids Corner (Safe Mode):** Dedicated child-friendly section with age filters and an optional parent PIN lock.
- **Offline PWA Reading:** Save books locally in browser `IndexedDB` and sync reading progress automatically when back online.
- **Admin Dashboard:** Local PDF/EPUB metadata extraction (title, author, page count, cover preview), direct file/cover URL entry, 14-category selector, duplicate book warnings, English public-domain importer with pre-import category & Kids Safe customization, and a user-report moderation queue.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, `pdfjs-dist`, `epubjs`, `vite-plugin-pwa` (`idb`) |
| **Backend** | Node.js, Express.js, TypeScript, Zod, JWT + Google OAuth (`google-auth-library`) |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **Hosting** | Vercel (SPA + Express Serverless API) |

---

## Repository Contents

```text
kitabloom/
├── brand/        # Official Kitabloom logo lockups, SVG icons, and brand guidelines
├── client/       # React + Vite + Tailwind PWA frontend
├── docs/         # Project documentation (PRD, SRS, UI/UX, Architecture, Dev Guide)
├── server/       # Express + TypeScript REST API & Vitest suite
├── .gitignore    # Git ignore rules
├── LICENSE       # Apache License 2.0
├── NOTICE        # Kitabloom trademark & brand asset notice
└── README.md     # Project overview
```

---

## License & Brand Notice

The source code in this repository is licensed under the **Apache License 2.0** — see [LICENSE](./LICENSE) for details.

Per Section 6 of the Apache License 2.0 and [NOTICE](./NOTICE), the **Kitabloom** name, wordmark, and brand logo assets inside `brand/` remain the exclusive brand identity of **Tayyab / Kitabloom** and may not be used to brand derivative works or forks without prior permission.
