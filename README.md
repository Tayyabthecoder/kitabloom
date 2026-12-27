<p align="center">
  <img src="./brand/kitabloom-final-brand-logo.jpg" alt="Kitabloom — Free E-Library" width="280" />
</p>

<h1 align="center">Kitabloom</h1>

<p align="center">
  <strong>A free, multi-language e-library web application where stories and knowledge bloom.</strong><br />
  Built for English &amp; Urdu (RTL) readers, students, and young learners.
</p>

---

## Overview

**Kitabloom** is a free online e-library built on the **MERN stack** with **Cloudflare R2** object storage and **Progressive Web App (PWA)** offline reading support. It brings together English literature, Urdu & regional classics (with authentic RTL and Nastaliq typography), student textbooks/notes, and a safe Kids Corner in one distraction-free reading platform.

> **Project Status:** Brand identity, UI/UX system, and technical architecture are finalized. Core application implementation is starting next.

---

## Planned Core Features

- **Hybrid Book Catalog:** Combines curated Public Domain APIs (*Gutendex* / *Open Library*) with Admin-uploaded PDF & EPUB books stored on Cloudflare R2.
- **Built-in Web Reader (PDF & EPUB):**
  - **Light**, **Sepia**, and **Dark** reading modes.
  - **Urdu & RTL Support:** Automatic right-to-left layout and `Noto Nastaliq Urdu` typography with proper line spacing.
  - **Study Tools:** Text highlighting, personal notes, page bookmarks, font/zoom controls, and cross-device reading progress sync.
  - **Read-Aloud (Text-to-Speech):** Browser-native speech synthesis for EPUB books and kids stories with speed controls.
- **Frictionless Discovery & 2-Page Preview:** Curated home shelves, filterable Browse page (Grid & List views), and a live **2-page guest preview** inside the reader before a free account sign-up wall (Email/Password or Google OAuth).
- **Personal Library:** Built-in shelves (`Currently Reading`, `Want to Read`, `Favorites`, `Completed`) plus a centralized Bookmarks & Notes dashboard.
- **Kids Corner (Safe Mode):** Dedicated child-friendly section with age filters and an optional parent PIN lock.
- **Offline PWA Reading:** Save books locally in browser `IndexedDB` and sync reading progress automatically when back online.
- **Admin Dashboard:** Direct-to-R2 drag-and-drop uploads with automatic cover/page-count extraction, duplicate book warnings, public-domain importer, and a user-report moderation queue.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, `pdfjs-dist`, `epubjs`, `vite-plugin-pwa` (`idb`) |
| **Backend** | Node.js, Express.js, TypeScript, Zod, JWT + Google OAuth (`google-auth-library`) |
| **Database** | MongoDB Atlas (Mongoose ODM) |
| **File Storage** | Cloudflare R2 (S3-compatible presigned uploads & direct range streaming) |
| **Hosting** | Vercel (SPA + Express Serverless API) |

---

## Repository Contents

```text
kitabloom/
├── brand/        # Official Kitabloom logo lockups, SVG icons, and brand guidelines
├── .gitignore    # Git ignore rules
├── LICENSE       # Apache License 2.0
├── NOTICE        # Kitabloom trademark & brand asset notice
└── README.md     # Project overview
```

---

## License & Brand Notice

The source code in this repository is licensed under the **Apache License 2.0** — see [LICENSE](./LICENSE) for details.

Per Section 6 of the Apache License 2.0 and [NOTICE](./NOTICE), the **Kitabloom** name, wordmark, and brand logo assets inside `brand/` remain the exclusive brand identity of **Tayyab / Kitabloom** and may not be used to brand derivative works or forks without prior permission.
