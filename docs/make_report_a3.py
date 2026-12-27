"""Generates docs/Report_Assignment3.docx (python-docx). Run from the repository root: python docs/make_report_a3.py"""
from docx import Document
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor

d = Document()
s = d.sections[0]
s.left_margin = s.right_margin = Inches(.9)
s.top_margin = s.bottom_margin = Inches(.8)
st = d.styles['Normal']
st.font.name = 'Calibri'
st.font.size = Pt(10.5)
st.element.rPr.rFonts.set(qn('w:eastAsia'), 'Calibri')
st.paragraph_format.space_after = Pt(5)
for n, sz in (('Heading 1', 14), ('Heading 2', 11.5)):
    h = d.styles[n]
    h.font.name = 'Calibri'
    h.font.size = Pt(sz)
    h.font.color.rgb = RGBColor(0x0e, 0x3d, 0x7e)
    h.paragraph_format.space_before = Pt(10)
    h.paragraph_format.space_after = Pt(4)
    h.paragraph_format.keep_with_next = True

# page numbers in the footer
fp = s.footer.paragraphs[0]
fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
for tag, text in (('begin', None), (None, 'PAGE'), ('end', None)):
    r = fp.add_run()
    if tag:
        el = OxmlElement('w:fldChar'); el.set(qn('w:fldCharType'), tag)
    else:
        el = OxmlElement('w:instrText'); el.set(qn('xml:space'), 'preserve'); el.text = text
    r._r.append(el)
    r.font.size = Pt(9)


def P(t, bold=False, italic=False, size=None, align=None):
    p = d.add_paragraph()
    _runs(p, t, bold, italic, size)
    if align is not None:
        p.alignment = align
    return p


def _runs(p, t, bold=False, italic=False, size=None):
    """`code` fragments are rendered in Consolas."""
    parts = t.split('`')
    for i, part in enumerate(parts):
        if not part:
            continue
        r = p.add_run(part)
        r.bold = bold
        r.italic = italic
        if size:
            r.font.size = Pt(size)
        if i % 2:
            r.font.name = 'Consolas'
            r.font.size = Pt((size or 10.5) - 1)


def B(t):
    p = d.add_paragraph(style='List Bullet')
    p.paragraph_format.space_after = Pt(2)
    if '||' in t:
        h, rest = t.split('||', 1)
        _runs(p, h, bold=True)
        _runs(p, rest)
    else:
        _runs(p, t)


def shade(c, color):
    tcPr = c._tc.get_or_add_tcPr()
    sh = OxmlElement('w:shd'); sh.set(qn('w:val'), 'clear'); sh.set(qn('w:fill'), color)
    tcPr.append(sh)


def table(rows, widths, size=9, center_from=1):
    t = d.add_table(rows=len(rows), cols=len(rows[0]))
    t.style = 'Table Grid'
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for i, row in enumerate(rows):
        for j, v in enumerate(row):
            c = t.cell(i, j)
            c.width = Inches(widths[j])
            c.text = ''
            p = c.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            _runs(p, str(v), bold=(i == 0), size=size)
            if center_from is not None and j >= center_from:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            if i == 0:
                shade(c, 'DCE6F7')
    d.add_paragraph().paragraph_format.space_after = Pt(2)
    return t


def cap(t):
    P(t, italic=True, size=9, align=WD_ALIGN_PARAGRAPH.CENTER)


def img(path, w=6.6):
    d.add_picture(path, width=Inches(w))
    d.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
    d.paragraphs[-1].paragraph_format.keep_with_next = True  # caption stays on the same page


def img_grid(items, w=3.25):
    t = d.add_table(rows=len(items) // 2, cols=2)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    for k, (path, caption) in enumerate(items):
        c = t.cell(k // 2, k % 2)
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.add_run().add_picture(path, width=Inches(w))
        cp = c.add_paragraph()
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        _runs(cp, caption, italic=True, size=8.5)
    d.add_paragraph().paragraph_format.space_after = Pt(2)


# ================================================================ title
P('Assignment 3. Implementation of Reactive Data Processing and Advanced Client-Side Routing', bold=True, size=16)
P('Project: FakeGuard (moderator interface of a fake-profile detection system) · React 19 + TypeScript + Redux Toolkit 2 + React Router 7')
P('Student: Akhan Orazgali, group CSE-2603M · Course: FrontEnd · Learning outcomes: LO1, LO2 · Repository branch: assignment-3')

# ================================================================ 1
d.add_heading('1. Introduction', 1)
P('FakeGuard is an information management system for moderators who review social-network profiles flagged by an ML model '
  '(the domain of my master’s thesis). Assignments 1–2 built the SPA and optimised a 5,000-row review grid. '
  'Assignment 3 turns it into a multi-user system: a profile catalogue with server-side search, filtering and pagination; '
  'a profile card with nested tabs; an administration module; and access control for three roles. '
  'Because the stack is React, Task 1 is solved with Redux Toolkit `createAsyncThunk` (the React variant of the task). '
  'The backend is an in-memory mock server with random 250–900 ms latency, token checks and per-request permission checks; '
  'it can be replaced by a real REST API through `VITE_API_URL` without changing the rest of the code.')
table([
    ['Deliverable', 'Where'],
    ['Reactive data processing', '`features/profiles/profilesSlice.ts`, `useProfileSearch.ts`, `features/admin/adminSlice.ts`, `features/auth/authSlice.ts`'],
    ['Routing architecture diagram', 'Figure 1 (source: `docs/diagrams/assignment3.html`)'],
    ['Role and permission specification', 'Section 2 and `docs/ROLES.md`; code: `core/auth/permissions.ts`, `app/access.ts`'],
    ['Demonstration of three roles', 'Section 5 (screenshots), demo logins admin / manager / user, password 1234'],
    ['Tests', '31 automated tests (Vitest + Testing Library), section 7'],
], [2.0, 4.6], center_from=None)

# ================================================================ 2
d.add_heading('2. Roles and permissions', 1)
P('Access is described with permissions, not with role checks scattered across components. Each role is a set of permissions; '
  'each module of the application requires a rule (all of / any of the permissions). The same table is used by the route guards, '
  'the navigation menu and the mock server, so the three cannot drift apart. Permissions are nested (user ⊂ manager ⊂ admin), which a unit test checks.')
table([
    ['Permission', 'Allows', 'User', 'Manager', 'Admin'],
    ['`dashboard:view`', 'statistics dashboard', '✔', '✔', '✔'],
    ['`profiles:read`', 'catalogue, search, profile card', '✔', '✔', '✔'],
    ['`profiles:decide`', 'mark profile as fake / genuine', '—', '✔', '✔'],
    ['`review:queue`', 'review queue (5,000 rows, bulk decisions)', '—', '✔', '✔'],
    ['`settings:threshold`', 'suspicion threshold', '—', '✔', '✔'],
    ['`audit:read`', 'decision log', '—', '✔', '✔'],
    ['`admin:users`', 'users, roles, account activation', '—', '—', '✔'],
    ['`admin:system`', 'system settings (API failure simulation)', '—', '—', '✔'],
], [1.45, 2.85, .7, .8, .7], center_from=2)
P('Resulting module access: the Regular User (analyst) sees the dashboard and a read-only catalogue; the Manager (senior moderator) '
  'additionally makes decisions, works with the review queue and settings, and sees only the “Decision log” tab of the administration module; '
  'the Administrator has everything, including user and role management. Two extra accounts exist for testing: a second analyst and a deactivated manager whose login is refused.')

# ================================================================ 3
d.add_heading('3. Reactive data processing with Redux Toolkit (Task 1)', 1)
d.add_heading('3.1 Asynchronous operations', 2)
P('Every API call goes through one transport (`core/api/http.ts`) shared by `createAsyncThunk` and the RTK Query code from Assignment 2. '
  'It adds the bearer token from the store, accepts an `AbortSignal` (the simulated network delay stops on abort, as `fetch` would) and normalises every failure to '
  '`ApiError {status, message}`. Thunks are created with `createApiThunk = createAsyncThunk.withTypes<…>()`, so the error type is always known and returned through `rejectWithValue`.')
table([
    ['Thunk', 'Request', 'Duplicate / race protection', 'States in the slice'],
    ['`searchProfiles`', 'GET /profiles/search?q&status&minScore&sort&page', '`condition`: same key + fresh (< 30 s) → skipped; abort on filter change; `requestId` check', 'loading (stale list dimmed), succeeded, failed + retry'],
    ['`fetchProfile`', 'GET /profiles/:id', 'started by the route loader; aborted by `request.signal`; cache per id', 'per-id entry: loading / succeeded / failed (404 shown)'],
    ['`decideProfile`', 'POST /profiles/decision', '`condition` blocks a second request for the same id; optimistic update + rollback', '`pendingDecisions` map, buttons disabled'],
    ['`login`, `refreshSession`', 'POST /auth/login, GET /auth/me', '`condition` blocks double submit', 'auth status + error message'],
    ['`fetchUsers`, `updateUser`, `fetchAudit`', 'GET /users, PATCH /users/:id, GET /audit', 'abort on unmount; per-user “saving” flag', 'loading / succeeded / failed per list'],
], [1.25, 1.75, 2.1, 1.5], size=8.5, center_from=None)
d.add_heading('3.2 Integration with routing', 2)
P('The URL is the single source of truth for the catalogue. `useProfileSearch` parses and validates the query string (`parseSearch`), '
  'builds a canonical key (`toQueryString`: defaults omitted, fixed parameter order) and runs an effect that depends only on that key: '
  '`const p = dispatch(searchProfiles({params})); return () => p.abort();`. Components never call the API directly — they change the URL, '
  'and the request is a consequence. Therefore Back/Forward, reload and a shared link all reproduce the same data. '
  'The search input keeps local state, is debounced for 400 ms and then written to the URL with `replace`, so typing does not flood the browser history.')
P('The profile card uses a React Router loader: on navigation to `/profiles/:profileId` the loader dispatches `fetchProfile` and wires '
  '`request.signal` to `thunk.abort()`. Data and the lazy route module are fetched in parallel (no render-then-fetch waterfall), and when the user clicks through '
  'profiles quickly, React Router cancels the previous navigation and with it the previous request. `shouldRevalidate` prevents the loader from re-running when only the filters change.')
img('docs/img/fig-flow.png', 6.0)
cap('Figure 2. Asynchronous data flow from the URL to the UI')
d.add_heading('3.3 Error handling', 2)
B('Request level.|| Transport errors become `ApiError`; thunks reject with it; aborted requests are not errors (`meta.aborted`) and leave the last good result on screen.')
B('Component level.|| Lists show loading, error with a “Retry” button (`force: true` bypasses the cache) and data; a stale list is dimmed instead of blanked while new results load.')
B('Application level.|| A listener middleware watches every rejected action (thunks and RTK Query): 401 → `sessionExpired` → redirect to login; 403 → notification. Mutations roll back their optimistic change.')
B('Routing level.|| `errorElement` catches render errors and failed lazy chunks; invalid `:profileId` and unknown profiles (404) are handled inside the card; unknown URLs show a 404 page.')

# ================================================================ 4
d.add_heading('4. Routing architecture (Task 2)', 1)
img('docs/img/fig-routes.png', 5.4)
cap('Figure 1. Route tree: guards, shared layouts, loaders and lazy boundaries')
B('Nested routes and shared layouts.|| `Layout` (menu, notifications, Suspense) wraps all protected pages; `ProfilesLayout` keeps filters and the list mounted while `ProfileDetailLayout` with tabs is rendered in its `<Outlet>`; `AdminLayout` holds the module tabs. Opening another profile or tab does not re-mount or re-fetch the list.')
B('Dynamic URL parameters.|| `/profiles/:profileId` with child routes `history` and `similar`; `/admin/users|audit|system`. Parameters are validated (non-numeric id → message, missing profile → 404 from the server).')
B('Query-string filtering.|| `?q&status&minScore&sort&page`; garbage values fall back to defaults; changing any filter resets the page to 1; paging pushes history entries, typing replaces them.')
B('Preserving navigation state.|| Links to cards and tabs carry `location.search`, so filters survive navigation; the “Profiles” menu item returns to the last search (stored in the slice); after login the user returns to the full original URL including the query string; cached results (30 s) make coming back instant; `ScrollRestoration` restores scroll.')
B('Lazy-loaded routes.|| Two strategies are used on purpose. Modules behind a permission (admin, review, settings) use `React.lazy` inside the guard — a user without access never downloads their code. The profile module uses React Router’s `route.lazy`, which loads the module in parallel with the loader’s data. Hovering a menu item preloads its chunk.')
P('Bundle impact: the initial JS grew from 401 KB / 127 KB gzip (Assignment 2 final version) to 432 KB / 139 KB gzip because the router data APIs, the listener middleware and the new slices are shared code; '
  'the new pages are separate chunks — profiles 8.3 KB / 3.0 KB gzip, administration 3.8 KB / 1.5 KB gzip.')

# ================================================================ 5
d.add_heading('5. Role-based access control (Task 3)', 1)
P('Protection is layered; each layer covers a different failure:')
table([
    ['Layer', 'Mechanism', 'What it prevents'],
    ['1. Authentication', '`ProtectedRoute` (layout route)', 'guest opens any protected URL → `/login`, original URL kept in `state.from`'],
    ['2. Route authorization', '`RequireAccess rule={ACCESS.x}`', 'typed URL of a forbidden module → 403 page; lazy chunk not loaded'],
    ['3. Loader authorization', '`guardedLoader(store, rule, …)`', 'loaders run before elements, so they check rights themselves and fetch nothing without them'],
    ['4. UI elements', '`<Can permission>`, `usePermission`, filtered menu/tabs', 'no buttons or links the role cannot use'],
    ['5. Server', 'token signature + expiry + role from DB on every request', 'requests that bypass the UI (DevTools, curl, edited localStorage) → 401/403'],
    ['6. Reaction', 'listener middleware', '401 → logout; 403 → message; logout clears all user data and the RTK Query cache'],
], [1.4, 2.1, 3.1], size=8.5, center_from=None)
P('Unauthorized-access scenarios covered by automated tests (section 7): a guest following a deep link; a user typing `/review`, `/settings`, `/admin`, `/admin/users`; '
  'a manager opening `/admin/users`; a user sending a decision request (server 403, optimistic change rolled back); a role edited to “admin” in localStorage (the admin page renders, but the server refuses the data); '
  'a forged token with another user name (bad signature → 401 → automatic logout); a deactivated account trying to log in. '
  'The role-specific screens and the manager’s 403 were also checked in a real browser (Figure 3).')
img_grid([
    ('docs/img/a3_06_user_profile_readonly.png', 'User: two menu items, read-only profile card'),
    ('docs/img/a3_02_manager_profiles.png', 'Manager: decision saved, history tab, filters kept in the URL'),
    ('docs/img/a3_04_manager_users_403.png', 'Manager: only the “Decision log” tab; /admin/users → 403'),
    ('docs/img/a3_05_admin_users.png', 'Administrator: user and role management (own role locked)'),
])
cap('Figure 3. The same application for the three roles')

# ================================================================ 6
d.add_heading('6. Technical analysis (Task 4)', 1)
d.add_heading('6.1 Selected reactive approach', 2)
P('The task allows RxJS (Angular) or Redux Toolkit (React). In a React + Redux code base, `createAsyncThunk` gives the same guarantees as an RxJS pipeline without a second reactive library. '
  'The Redux store plays the role of a `BehaviorSubject` (current value + subscription through `useSelector`); the effect keyed by the canonical query string is the source stream. '
  'The RxJS operators map onto explicit mechanisms:')
table([
    ['RxJS operator', 'Equivalent in this project'],
    ['`debounceTime(400)`', '`useDebounce` on the search input before the URL is updated'],
    ['`distinctUntilChanged()`', 'canonical key + effect dependency; `condition` skips a fresh identical result'],
    ['`switchMap`', '`promise.abort()` in the effect cleanup / loader `request.signal` + `requestId` check in reducers'],
    ['`exhaustMap` (ignore while busy)', '`condition` on `decideProfile` and `login` (double click / double submit)'],
    ['`catchError`', '`rejectWithValue(ApiError)` → `failed` state, retry button, rollback, listener for 401/403'],
    ['`shareReplay` / cache', 'result kept in the slice with `fetchedAt`, reused for 30 s'],
], [2.0, 4.6], center_from=None)
P('RTK Query (used in Assignment 2 for the dashboard and the review queue) handles caching automatically, but `createAsyncThunk` was chosen for the new modules because the task asks for it and '
  'because the explicit `pending/fulfilled/rejected` reducers make each anti-race decision visible and testable. Both share the transport; a decision made through a thunk invalidates the RTK Query tags, so the dashboard and the queue stay consistent.')

d.add_heading('6.2 How asynchronous requests are managed', 2)
P('A request goes through a fixed life cycle: (1) a URL or user action changes; (2) `condition` decides whether a request is needed; (3) `pending` stores `meta.requestId` and switches to loading while keeping the previous data; '
  '(4) the transport sends the request with the token and the abort signal; (5) the server authenticates and authorises; (6) `fulfilled` or `rejected` is applied only if its `requestId` is still the current one; '
  'aborted requests return the slice to its last good state; (7) cross-cutting reactions (session expiry, notifications, cache invalidation) happen in the listener middleware, not in components.')

d.add_heading('6.3 Race conditions and redundant requests', 2)
P('With random latency the order of responses is not the order of requests. A Monte-Carlo simulation of the mock latency (250–900 ms, 200,000 trials) shows how often an older response would arrive after a newer one if nothing protected the state: '
  '42.5 % for two requests 50 ms apart, 29.6 % at 150 ms, 7.4 % at 400 ms; when 8 characters are typed at 120 ms intervals without debounce the final list would be wrong in 43.2 % of cases. '
  'The race is therefore real, not theoretical. Scenarios and their handling:')
table([
    ['Scenario', 'Risk without protection', 'Handling', 'Verified by'],
    ['Fast typing', 'request per key, out-of-order results', 'debounce 400 ms + replace URL', 'test: 5 keys → 1 request'],
    ['Fast filter switching', 'stale response overwrites the newest', 'abort previous + `requestId` check', 'test: slow “1” vs fast “10007”'],
    ['Leaving the page during a request', 'state updated after unmount', 'abort in effect cleanup; aborted ≠ error', 'test: abort keeps last result'],
    ['React StrictMode double effect', 'two identical requests in dev', 'first request aborted by cleanup', 'test: one completed request'],
    ['Clicking through profiles', 'several detail requests in flight', 'router cancels `request.signal` → abort', 'not automated (router internals)'],
    ['Revisiting / same filters', 'identical request again', '`condition` + 30 s freshness', 'test: 2 dispatches → 1 request'],
    ['Changing filters on a card page', 'card loader re-runs', '`shouldRevalidate` on `profileId` only', 'test: tabs keep list, no new search'],
    ['Double click on a decision', 'duplicate POST, duplicate audit record', '`condition` on pending id', 'test: 2 dispatches → 1 POST'],
    ['Detail refresh during a decision', 'old status overwrites optimistic one', 'pending decision wins in reducer', 'not automated'],
], [1.45, 1.7, 1.85, 1.6], size=8, center_from=None)
P('Remaining limits: the cache is single-entry for the search (only the last key), so going back two filter states re-fetches; abort stops the client from waiting but a real server may still execute a cancelled request, '
  'so mutations are protected by `condition` rather than by abort; the 30 s freshness can show slightly outdated data, which is acceptable for a moderation list and is refreshed after each decision.')

d.add_heading('6.4 Contribution of routing and access control to architecture and security', 2)
P('Routing is the skeleton of the architecture: each module is a branch of the route tree with its own layout, guard and code chunk, and the URL encodes the user’s place and filters, which makes state reproducible and shareable. '
  'Putting the guards in the tree (layout routes) instead of inside pages means a new page automatically inherits the protection of its branch. '
  'The access table (`ACCESS`) is used by both the router and the menu, so a hidden menu item and a blocked URL always agree.')
P('For security, the client is not trusted: guards, hidden buttons and the role in localStorage are usability features that any user can bypass. The decisive checks are on the server — the token is signed, carries no role, '
  'and the role is read from the user database on every request, so a role change or account deactivation by the administrator takes effect immediately and a manipulated client gets 403. '
  'Two less obvious points were addressed: route loaders run before element guards (so loaders check permissions themselves), and `React.lazy` inside a guard keeps privileged code from being downloaded by users who cannot use it. '
  'Limits of the prototype: the mock signature is a hash, not a cryptographic HMAC/JWT; the token is stored in localStorage and would be exposed to XSS — in production an httpOnly, SameSite cookie with server-side sessions or short-lived tokens with refresh would be used.')

# ================================================================ 7
d.add_heading('7. Testing', 1)
P('`npm test` runs 31 tests (all passing): permission matrix, query-string parsing, thunk states, race/abort/dedupe behaviour, optimistic rollback, forged token, immediate effect of a role change, '
  'and integration tests that render the real route tree (`createMemoryRouter(createRoutes(store))`) for each role. The mock network uses 5–15 ms latency in tests; race tests set per-URL latency.')
table([
    ['Group', 'Key checks'],
    ['Unauthorized access (8)', 'guest → login and back to `/profiles?status=confirmed&sort=age_asc`; wrong password; deactivated account; user → 403 on /review, /settings, /admin, /admin/users and no protected request sent; manager → /admin redirects to audit, /admin/users 403; admin sees users; role edited in localStorage → server 403; unknown URL → 404'],
    ['Async processing (9)', 'loading → succeeded; out-of-order responses; abort; cache/force; 503 error state; optimistic update + rollback on 403; double click → one POST; forged token → 401 → logout; role changed by admin works without re-login'],
    ['Routing (5)', 'card by `:profileId`, tabs keep the query string and do not re-fetch the list; read-only card for user; select → URL, 5 keystrokes → 1 request; StrictMode → one completed request; invalid id and 404 profile'],
    ['Specification and earlier work (9)', 'role matrix and nesting, URL validation, Assignment 1–2 filtering and review-page tests'],
], [1.7, 4.9], size=8.5, center_from=None)

# ================================================================ 8
d.add_heading('8. Conclusion', 1)
P('The application now processes asynchronous data predictably: requests follow the URL, are debounced, cancelled when obsolete, deduplicated when repeated, and their results are accepted only if they belong to the latest request. '
  'Navigation is organised as a tree of nested layouts with dynamic parameters, query-string filters that survive navigation and login, and lazy modules. '
  'Three roles get different menus, pages and actions, while the server remains the final authority, which the unauthorized-access tests confirm.')
P('Reproduction: `git checkout assignment-3 && npm install && npm run dev` (logins admin / manager / user, password 1234); `npm test`; '
  'report: `python docs/make_report_a3.py`; diagrams and screenshots: `bench/a3-diagrams.mjs`, `bench/a3-screenshots.mjs`.', size=9.5)

d.save('docs/Report_Assignment3.docx')
print('saved docs/Report_Assignment3.docx')
