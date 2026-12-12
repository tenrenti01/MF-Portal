# MF-Portal (MindForge)

MindForge: a login page where students open the learning materials they have access to.

## Files
- `index.html` — the whole portal (login, student home, admin control panel). Served by GitHub Pages.
- `Code.gs` — a copy of the Apps Script backend that lives in the portal Google Sheet (Extensions > Apps Script).

## How it works
1. A student signs in with their email and password.
2. Apps Script checks the Users and Access tabs of the Google Sheet.
3. The student sees only the subjects and decks they are allowed to open.
4. Every sign-in and opened deck is written to the Logs tab.

## Admin
Sign in with an account whose Role is `Admin` to see the Admin page: add or pause students, give or remove access, check materials and activity. You can also edit the Sheet directly.
