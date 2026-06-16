# BigQuery Release Notes Dashboard & X (Twitter) Composer

A developer-centric web application built with **Python Flask** and **Vanilla HTML/CSS/JavaScript** that consumes, parses, and structures live BigQuery release notes. It splits combined feed entries into distinct updates, facilitates quick keyword searches, filters by category types, and embeds an interactive Composer to edit and share updates directly to X (Twitter).

---

## 🛠 Tech Stack & Dependencies

- **Backend (Python 3.x / Flask)**:
  - `Flask`: Lightweight WSGI web application framework.
  - `requests`: Fetching the live Google Cloud BigQuery RSS/Atom XML feed.
  - `beautifulsoup4` (`bs4`): Extracting and splitting embedded release note items from combined HTML markup.
  - `xml.etree.ElementTree` (Standard Lib): Reading and parsing Atom XML feed namespaces.
- **Frontend (Vanilla Stack)**:
  - `HTML5` & `CSS3`: Semantic structures and a custom modern dark-theme styling inspired by Google Cloud.
  - `JavaScript (ES6+)`: Client-side state management, search querying, category filters, text truncation, and clipboard/Web Intent integrations.
  - `FontAwesome`: Vector icons for filters and action button UI indicators.
  - `Google Fonts (Outfit & Inter)`: Sleek, premium typography combination.

---

## 📐 System Architecture

The data flows from Google Cloud's live XML feed endpoint down to a modularized single-page dashboard:

```mermaid
graph TD
    A[Google Cloud Feeds] -->|XML Atom Feed| B(Flask Backend)
    B -->|requests.get| C{feed_parser}
    C -->|xml.etree.ElementTree| D[Parse Dates & Links]
    C -->|BeautifulSoup4| E[Split HTML by Heading h3]
    E -->|API Response| F[JSON endpoint: /api/notes]
    F -->|Fetch API| G(JavaScript App State)
    G -->|Render Cards| H[Interactive Feed UI]
    G -->|Interactive click| I[Tweet Composer & Preview]
    I -->|Pre-fill & Truncate text| J[Mock X Post Preview]
    J -->|Post to X| K[Twitter Intent API]
    J -->|Copy Text| L[Clipboard Success Toast]
```

---

## 💡 Key Engineering Challenges & Solutions

### 1. The Combined Entry Splitting Problem
**Challenge:** The Google Cloud feed groups all release notes for a single day into a single `<entry>` containing combined HTML inside `<content type="html">`. Displaying this raw HTML as one block makes it impossible to search, categorize, or tweet about a *specific* feature/change.

**Solution:** In `app.py`, we implemented an HTML sibling parsing algorithm using `BeautifulSoup`. We parse the raw HTML and iterate through its children:
- When a heading tag (`<h3>`, `<h4>`, or `<h2>`) is encountered (e.g., `<h3>Feature</h3>`, `<h3>Issue</h3>`), it registers a new update block and type.
- Subsequent paragraph `<p>`, list `<ul>`, and code element siblings are collected under that category block until the next heading is reached.
- This creates clean, queryable JSON records that map 1-to-1 with distinct platform updates, which can then be isolated, searched, and shared individually.

### 2. Precise X (Twitter) Character Counting Logic
**Challenge:** X restricts tweets to 280 characters. However, X handles links differently: **any URL is always counted as exactly 23 characters** by their shortener (`t.co`), regardless of its actual character length.

**Solution:** In `static/app.js`, the character counter dynamically parses text length and link attachment:
$$\text{Total Count} = \text{Textarea Length} + 1 \text{ (space)} + 23 \text{ (shortened link)}$$
If the total count exceeds 280:
- The UI counter displays a red warning.
- The "Post to X" button is programmatically disabled.
- An alert tooltip prevents the user from posting an invalid draft.

---

## 📂 Project Structure

```bash
antigravity-demo/
│
├── app.py                 # Flask server, route controller, feed parsing engine
├── requirements.txt       # Python dependencies list
│
├── templates/
│   └── index.html         # Single Page Dashboard view, X mockup structure
│
└── static/
    ├── style.css          # Premium Dark Mode theme styles, type badges, toast layout
    └── app.js             # Client state manager, filtering, composer, clipboard toast
```

---

## ⚡ Getting Started & Installation

### Prerequisites
- Python 3.8 or higher
- pip (Python Package Installer)

### 1. Clone & Navigate
```bash
git clone https://github.com/your-username/bigquery-release-notes.git
cd bigquery-release-notes
```

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Run the Development Server
```bash
python app.py
```

### 4. Open in Browser
Open your browser and navigate to:
**[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🌟 Key Application Features

- **Live XML Scraping**: Auto-requests fresh entries directly from Google Cloud Feed with loading feedback.
- **Search & Filter Tags**: Real-time filtering matching text content or specific categories (Features, Changes, Issues, Announcements, Breaking).
- **Interactive Card Selection**: Clicking cards highlights them with a blue glow effect and populates them into the editor.
- **Twitter share intent**: Redirects to X with URL-safe pre-formatted tweet text.
- **Mock Twitter/X Post Preview**: Live, visual mockup reflecting user edits (including highlights on URLs and inline code snippets).
- **Clipboard Utility**: Copies the combined status (text + link) with a checkmark Toast notification.

---

## 📄 License
This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
