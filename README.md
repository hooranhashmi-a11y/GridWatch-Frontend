# GridWatch GH – Frontend

## Project overview
GridWatch GH is a community platform for people in Ghana to log and share live power status ("dumsor"), confirm each other's reports, read safety and energy-saving tips, and follow official advisories.

This repository is the **frontend**: a single-page website built with plain **HTML, CSS and JavaScript**. It talks to the GridWatch backend API (Node.js, Express, PostgreSQL), which lives in a separate repository.

### What users can do
- They can Register, log in, and edit a profile with their city, neighbourhood and backup power setup
- Post live power status reports and filter the feed by area, status and time
- Confirm recent reports, comment on them, and mark their own reports as resolved
- View a summary of the last 24 hours for any area
- Follow areas and view a "Following only" feed(extra)
- Read safety and energy-saving tips, filter and search them, and save favourites
- Read official advisories(extra)
- Switch between light and dark mode(extra)
- Share a report on WhatsApp(extra)
- **Admins** can verify or remove reports, publish, edit and delete advisories, and view platform metrics

## Deployment links
| Frontend (GitHub Pages) | https://hooranhashmi-a11y.github.io/GridWatch-Frontend/ |
| Backend API (Render) | https://gridwatch-backend-szzf.onrender.com |
| Frontend repository | https://github.com/hooranhashmi-a11y/GridWatch-Frontend |
| Backend repository | https://github.com/hooranhashmi-a11y/GridWatch-Backend |

NB: The backend runs on Render's free plan, so it sleeps when idle. The first load after a break can take about a minute. Please wait and refresh.

## Login details
| Normal user | testuser@example.com | password123
| Admin | admin@gridwatch.com | Admin@123

You can also register a new account from the site.

## Feature checklist
### Requirement 1: Accounts and location profiles
| User registration and login | ✅
| Set city / suburb / neighbourhood and preferred backup setup | ✅
| Edit profile details | ✅

### Requirement 2: Outage and power status feed
| Post live power status (area, status, estimated duration or notes, timestamp) | ✅
| Search and filter by area, status and recency | ✅

### Requirement 3: Community advisories, tips and verification
| Confirm / upvote recent reports | ✅
| Safety and Energy-Saving Tips with filter, search and bookmarks | ✅
| Summary of recent reports for a chosen area | ✅

### Requirement 4: Admin moderation and insights
| Admin actions restricted to the admin role | ✅
| Verify or remove false / spam reports; publish and edit official advisories | ✅
| Platform metrics (total reports, active outage areas, registered users) | ✅

### Extra features I added
| Mark a report as resolved / reopen it | ✅
| Comments on reports | ✅
| Follow areas, with a "Following only" filter | ✅
| Dark mode (remembered in the browser) | ✅
| Share a report on WhatsApp | ✅

## Technology

HTML, CSS and vanilla JavaScript (no frameworks). The page calls the backend with `fetch()`. Login tokens are kept in the browser's `localStorage`, and user-written text is escaped before it is shown on the page.

## Installation (run locally)

1. Set up and start the backend first (see the backend repository's README). It should be running at http://localhost:5000.
2. Clone this repository and open the folder in VS Code.
3. Install the **Live Server** extension, then right-click `index.html` and choose **Open with Live Server**. The site opens at http://127.0.0.1:5500.
4. `js/config.js` automatically uses `http://localhost:5000` when the site is opened on localhost, and the Render backend address when it is opened from GitHub Pages.

## AI Accountability & Attribution Log
Claude (Anthropic) | Scaffolding the HTML, CSS and JavaScript; layout and styling ideas; explaining GitHub Pages deployment | Added the extra features to the code step by step; tested every page on my computer and on the live site as a normal user and as an admin; connected the frontend to my Render backend address; set up GitHub Pages; fixed my deployment mistakes |

**Personal reflection:** When I first opened the live site it showed an "API is not defined" error. I traced it to `config.js`, where I had pasted my Render address without quotation marks, so the file failed and the `API` constant was never created. Adding the quotes fixed it, and I learned to check the browser console for the first error and to double-check small syntax details in configuration files.
