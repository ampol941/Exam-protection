# CLAUDE.md — EyeGuard / FormGuard Project Context

This document provides complete project context, architecture decisions, and commands for **EyeGuard / FormGuard** so you can understand and work on the codebase immediately.

## 1. Project Overview & Tech Stack
**EyeGuard (FormGuard)** is an online examination and anti-cheat proctoring platform for teachers and students.
- **Backend**: Laravel 12 (PHP 8.2/8.3), Filament v5 (Admin Panel at `/admin`), Laravel Reverb (WebSockets), Spatie SimpleExcel
- **Frontend**: Inertia.js v2 + React 19 + TypeScript + Material UI (MUI v7) + Tailwind CSS v4 + Wayfinder
- **Database**: SQLite (`database/database.sqlite`) or MySQL (`eyeguard`)
- **External Access**: Frequently tested across mobile devices via Cloudflare Tunnel (`npx cloudflared tunnel --url http://127.0.0.1:8000`)

## 2. Essential Commands
```bash
# Start local development server
# --no-reload is required: without it Laravel ignores PHP_CLI_SERVER_WORKERS and serves one request at a time.
# Restart the server after changing .env.
php artisan serve --host=0.0.0.0 --port=8000 --no-reload

# Build frontend production assets (REQUIRED when testing via Cloudflare Tunnel)
npm run build

# Start Vite dev server (for localhost-only development)
npm run dev

# Start WebSocket server (optional, system has fallback polling)
php artisan reverb:start

# Clear all Laravel caches
php artisan optimize:clear
```

## 3. Core Architecture & Custom Features

### A. Dual Authentication Guards (`config/auth.php`)
1. **`web` Guard (`App\Models\User`)**: Teachers/Owners who create forms, import exams, and monitor sessions.
2. **`student` Guard (`App\Models\ExamParticipant`)**: Students taking an exam via a shared link.
   - Protected by `App\Http\Middleware\EnsureExamStudent`, which verifies both `auth()->guard('student')->check()` and that `$currentStudent->exam_session_id === $examId`.

### B. Direct Exam Sharing (No Manual Scheduling Required)
- Teachers do **not** need to manually create or schedule exam sessions (`start_date` / `end_date`).
- `FormController::ensureDefaultExamSession(Form $form)` automatically creates and maintains a default `ExamSession` (10-year window) for every form.
- `ExamController::ensureExamOpen()` is a no-op so shared links (`/exams/{exam}/join`) are always accessible.
- **Student Join Validation (`resources/js/pages/exams/join.tsx` & `ExamController::storeJoin`)**:
  - `number` (Student ID) accepts **digits only (`0-9`)** with a **minimum of 11 digits** (`regex:/^[0-9]{11,}$/`), and is unique per exam with a database index. Names may repeat.
  - Features real-time keystroke blocking, shake animation, and live digit count feedback.

### B2. Authorization
- Teacher-only exam routes (`monitor`, `kick`, `open`/`close`, `cheat-history`, `cheat/allow`, `cheat/ban`, `export/*`, `DELETE /exams/{exam}`) sit under `auth:web`, and every such `ExamController` action starts with `ensureExamOwner()` / `ensureExamOwnerOfParticipant()`.
- All `/google/*` routes require `auth:web`.
- The `exam.{examId}` broadcast channels only admit the form owner (`ExamSession::isOwnedBy`).
- **Accounts**: there is no sign-up page or password reset. Admins manage users in `/admin` (`UserResource`, which has no delete because deleting cascades to forms and results), or with `php artisan user:save email --name= --role=`. The seeder creates no accounts.
- **Rate limits**: exam routes use the `exam` limiter, counted per student rather than per IP, because a whole class can share one IP. Login allows 3 failures per email and IP (`$request->ip()`).
- **Uploads**: stored file extensions come from the file's content (`$file->extension()`), never the client's file name.
- `showExam` hides `question_answer` and `choices.is_correct` before sending questions to students. Do not send answer keys to the student guard.
- Student answers are saved with bound query-builder updates (`syncAnswersFromPayload`). Never build SQL by string concatenation.

### C. Dual Real-Time Proctoring Engine (`/exams/{exam}/monitor`)
- **Synchronous Broadcast (`ShouldBroadcastNow`)**: `App\Events\ParticipantUpdated` and `App\Events\ParticipantCheated` implement `ShouldBroadcastNow` to bypass database queues and dispatch immediately.
- **Crash-Proof Broadcasting (`ExamController::safeBroadcast`)**: All `event(new ParticipantUpdated(...))` calls are wrapped in `safeBroadcast()` with a `try/catch (\Throwable $e)` block so that if Reverb (port 8080) is offline or `BROADCAST_CONNECTION=log` is used, student exam actions never throw a 500 error.
- **Smart 3-Second Polling Fallback (`resources/js/pages/exams/monitor.tsx`)**: Runs `router.reload({ only: ['participants'] })` every 3 seconds alongside Laravel Echo so the teacher monitor page updates continuously even over single-port Cloudflare Tunnels where WebSockets on port 8080 are unreachable.

- **Participant Sorting (`App\Services\ParticipantSorter`)**: `monitor` takes `sort` and `direction`, defaulting to student number ascending. It sorts the whole room in PHP before paginating, so the order holds across pages and through polling.
  - Names sort ก-ฮ ignoring title prefixes (`นาย`, `นางสาว`, ...) and tone marks, and leading vowels count by the next consonant (`เอก` under อ). SQL collation can't do this.
  - Missing values such as ungraded scores stay last in both directions.

### D. Mobile & Desktop Anti-Cheat (`resources/js/pages/exams/show.tsx`)
- Detects and reports cheat events (`POST /exams/{exam}/cheat`) for:
  - `tab_switch`: `visibilitychange` (`document.hidden`), `pagehide`
  - `window_blur`: `window.onblur` (floating windows, notification shade, app switcher)
  - `screen_resize_split`: `visualViewport` / window resize > 25% of screen height/width (split-screen multitasking on Android/iPad)
  - `exit_fullscreen`: Fullscreen API exit on supported devices
- Includes a 1.5s grace period during initial exam start and page refresh to avoid false positives.

- **Theme**: the exam page has a light/system/dark toggle (`resources/js/components/exams/ExamTheme.tsx`), saved in `localStorage`. Use theme palette colors on this page, not hard-coded ones. Question images keep a white background in every theme, because transparent images often contain black text.

### D2. Per-Student Shuffling (Anti-Copy)
- Controlled per form by `forms.shuffle_questions` and `forms.shuffle_choices` (both default `true`). Teachers toggle them in `resources/js/components/forms/ShuffleSettings.tsx`, which is shown on the create and edit pages. With `shuffle_questions` off, questions follow `questions.order`.
- **Paused students** can only return through `allowCheat`; `startExam` leaves them paused.
  - `showExam` sends questions only to `started` students.
  - `submit` and `force-submit` are refused until the deadline passes.
  - `autosave` accepts answers for 60s after the latest cheat report (`PAUSE_GRACE_SECONDS`), for answers already queued. After that it returns 403 `status: paused`, and the client keeps them in its queue to resend once allowed.
- **Allowing a paused student** (`allowCheat`) keeps their answers. `reset_answers` erases them permanently, so it defaults to off on the server and in the monitor dialog.
- **Question order**: assigned once per participant by `ExamController::assignQuestions()` (used by `startExam` and `allowCheat`) and stored in `exam_participant_questions.order`. Both callers lock the participant row, and a unique index on `participant_id, question_id` stops double-pressed Start from creating a second set.
- **Choice order**: `App\Services\ChoiceShuffler` reorders choices in `showExam`, seeded by `participant_id|question_id`. Each student gets a different order that stays the same on refresh, and nothing is stored in the DB. Grading uses choice IDs, so the display order never affects scores.
  - "All/none of the above" style choices (`ถูกทุกข้อ`, `ไม่มีข้อใดถูก`, `All of the above`, ...) stay pinned last.
  - Questions with choices that refer to other choices by position (`ก และ ข`, `ข้อ 1 และ 3`, `Both A and B`) are not shuffled.
  - `show.tsx` labels choices ก. ข. ค. ง. by displayed position, so neighbours saying "ตอบ ข" point to different answers.

### D3. Exam Time Limit & Extensions
- `forms.time_limit_minutes` defaults to **60**, and teachers can set it to 1–600 minutes in two places:
  - **Create/edit form**: `resources/js/components/forms/TimeLimitSetting.tsx`. This saves the whole form, so it fails if any choice question has no answer key (common after a public Google Forms import).
  - **Monitor page**: the "ตั้งเวลาสอบ" button opens `TimeLimitDialog.tsx`, which posts to `POST /exams/{exam}/time-limit` and saves only the time.
- A reduction is refused, in both places, if any student who is still within their deadline would be left with under 5 minutes (`ExamTimeService::studentsCutShortBy`).
- The clock starts at `exam_participants.started_at`, which is set on the first `startExam` and never reset.
- Teachers can add time to the whole session (`exam_sessions.extra_minutes`) or to one student (`exam_participants.extra_minutes`). The combined extra is **capped at 30 minutes per student**.
  - Routes: `POST /exams/{exam}/extend-time` and `POST /exams/{exam}/extend-time/{participant}`.
  - UI: `ExtendTimeDialog.tsx` on the monitor page.
- `App\Services\ExamTimeService` computes deadlines live: `started_at + limit + min(30, exam extra + participant extra)`. Changing the limit or extra time takes effect immediately.
- **Server-side enforcement** (`ExamController`):
  - `showExam`/`startExam` finalize overdue students.
  - `autosave`/`submit` reject new answers after `GRACE_SECONDS` (**180s**) past the deadline; `showExam`/`startExam` also wait out the grace so answers queued offline can still be flushed.
  - After the deadline, submit no longer requires every question to be answered.
  - `monitor` and exports sweep abandoned overdue students via `finalizeOverdueParticipants()`.
- **Client** (`show.tsx`):
  - Counts down with a server clock offset (`server_now`).
  - Polls `GET /exams/{exam}/time` every 15s to pick up extensions and shows a notice.
  - Auto-posts `force-submit` with the latest answers at 0.
  - The monitor page shows a live "เวลาที่เหลือ" column (`RemainingTime.tsx`).

### D4. Offline-Safe Answers (`show.tsx`)
- **Autosave**: `POST /exams/{exam}/autosave` is called with `fetch` and always returns JSON (`saved`, `status`, `deadline`, ...). It is idempotent, so the client may resend.
- **Local queue**: unsent answers (pending and in-flight) are mirrored to `localStorage` under `eyeguard:exam:{examId}:{studentId}:pending`. On page load, server answers are overlaid with the local queue (local wins), and the queue is resent.
- **Retries**:
  - Backoff is 2s → 30s and never gives up.
  - Sync is triggered on `online`, on `visibilitychange`, and by a 10s heartbeat.
  - On `pagehide`, a `keepalive` fetch sends what is left.
- **Error statuses**:
  - 401 JSON (session lost, from `EnsureExamStudent` when `expectsJson()`) and 403 (banned) stop auto-retry but keep the answers locally.
  - 422 drops that batch.
- **Submit / force-submit** use `submitReliably()`. Inertia does not call `onError` on network failure and cancels a visit when another starts, so it retries from `onFinish`/`onCancel` until it reaches `exams/result`.
- Never switch autosave back to `router.post`: it bypasses `onError` on network loss and reloads the whole exam page on every save.

### D5. Result & Answer-Key Visibility
- **Form settings**: `forms.show_score_immediately` (default `true`) and `forms.allow_answer_review` (default `false`), edited via `resources/js/components/forms/ResultVisibilitySettings.tsx`.
- **Release**: the teacher presses "เผยแพร่ผลสอบ" on the monitor (`POST /exams/{exam}/release-results`), which sets `exam_sessions.results_released_at`.
  - The release dialog has a "แสดงเฉลย" checkbox, ticked by default every time. It saves to `allow_answer_review` (`show_answers`), so teachers can decide without saving the whole form, and its value replaces whatever the form setting was.
  - **Refused while anyone is in progress** (`started`/`paused`).
  - **After release**, `storeJoin` refuses new students and `startExam` refuses students who have not started, so early finishers cannot leak the key to anyone still able to sit the exam.
  - `POST /exams/{exam}/hide-results` undoes the release.
- **`showResult`**:
  - The score is sent only if `show_score_immediately || released`.
  - Per-question review (`buildAnswerReview()`: choices with `is_correct`/`selected`, text answers with the key) is sent only if `allow_answer_review && released`.
  - The answer key never appears in props before release.
- **Looking back at the exam** (`forms.allow_exam_review`, default `true`):
  - A finished student can open their questions and own answers right away, without waiting for release (`buildExamReview()`, `resources/js/components/exams/ExamReview.tsx`).
  - It is read-only and shows one question at a time.
  - These props must never include `is_correct`, the answer key, per-question points, or feedback, because other students may still be sitting the exam. A finisher can still pass the questions on to them, which the setting's caption warns teachers about.
  - Once the full review is visible, it replaces this view.
- **`result.tsx`**:
  - Polls every 20s while waiting for release.
  - The review shows choices in the student's own shuffled order with ก. ข. ค. ง. labels.
  - The review has no text selection or context menu, and is hidden when printing.

### D6. Manual Grading (Essay / `question_type = answer`)
- **Single source of truth**: `App\Services\GradingService`. It is used for submit scoring (`ExamController::calculateScore`), the result review, the grading page, and all Excel exports.
  - **choice**: correct = full points; wrong/unanswered = 0.
  - **answer**: the teacher's `awarded_points` always wins (0..max, partial allowed). Otherwise an exact match (case/space-insensitive) gets full points, and anything else is `pending` (0 until graded).
- **Columns**:
  - `exam_participant_questions`: `awarded_points`, `feedback`, `graded_by`, `graded_at`; `question_answer` is now `text`.
  - `exam_participants.score` is `decimal(8,2)`.
- **Grading page** `GET /exams/{exam}/grading?participant=` (`App\Http\Controllers\GradingController`, `resources/js/pages/exams/grading.tsx`):
  - Shows one student at a time, with quick 0 / half / full buttons, a points field, and feedback.
  - Has "save & next pending student".
  - `POST /exams/{exam}/grading/{participant}` saves and recomputes the total. Sending `points: null` reverts to auto-grading.
  - Only finished students and only `answer`-type items can be graded.
- **Elsewhere**:
  - The monitor shows a "ตรวจข้อเขียน" button with a pending badge (`resultSettings.pending_grading_count`), and the release dialog warns about ungraded answers.
  - Students see per-question points and feedback in the review after release.
- **Excel caveat**: `SimpleExcelWriter::toBrowser()` calls `exit`, so feature tests must not hit export routes in-process.

### D7. In-App Browser Block (Messenger / Facebook / LINE)
- **Detection**: `resources/js/lib/inAppBrowser.ts` and `App\Support\InAppBrowser` (keep them in sync) detect `FBAN|FBAV|FBIOS|FB_IAB` → messenger and `Line/` → line from the User-Agent.
- **LINE**: auto-redirects once with `?openExternalBrowser=1`.
- **Guard modal**: `InAppBrowserGuard.tsx` is a non-dismissible modal on `join.tsx` and `show.tsx`. It offers an Android Chrome `intent://...;package=com.android.chrome;S.browser_fallback_url=...;end` button, copy-link, and ... menu instructions.
- **Join is blocked too, not just start**: the student session cookie would stay in the in-app browser, and re-joining in Chrome fails because the student number is unique per exam.
- **Server backstop**: `storeJoin` and `startExam` reject in-app user agents.

### D8. One Question per Page & Answer-Similarity Analysis
- **One question per page** (`show.tsx`):
  - Only `questions[currentIndex]` is rendered, with prev/next buttons and a numbered grid (green = answered).
  - The current index is kept in `sessionStorage`, so a refresh returns to the same question.
  - The goal is that one screenshot shows a single question, and question order is shuffled per student.
- **`answered_at`**: `exam_participant_questions.answered_at` is set in `syncAnswersFromPayload` only when the answer actually changes; identical autosave resends are skipped.
- **Similarity analysis**: `GET /exams/{exam}/similarity` (`SimilarityController`, `App\Services\AnswerSimilarityService`, `resources/js/pages/exams/similarity.tsx`).
  - Compares every pair of participants. It is O(n²·q); 200 students × 50 questions takes about 1.4s.
  - **Same wrong choice**: the chance per question is the unbiased Σn(n−1)/W(W−1) over *other* students' wrong choices (leave-pair-out, so popular distractors aren't suspicious).
  - **Tail probability** is a Poisson-binomial tail, multiplied by the number of pairs (Bonferroni).
    - `adjusted ≤ 0.01` (with ≥4 same-wrong) → high.
    - `adjusted ≤ 1` (with ≥3) → medium.
  - **Other signals**:
    - Identical non-key essay text is weighted by rarity, and only flags at weight ≥ 0.5 (`MIN_TEXT_WEIGHT`: shared by at most 4 students).
    - Suspicious matches answered within 20s exclude popular distractors. `nearTime >= 3` flags by itself only when `shuffle_questions` is on, because without shuffling everyone answers the same question at about the same time.
  - **Simulated accuracy** (40 students, 50 questions, one planted copier):

    | Wrong answers copied | Shuffled, answered at different times | Shuffled, answered within 15s |
    |---|---|---|
    | 5 | 0% | 76% |
    | 9 | 15% | 95% |
    | 12 | 39% | 100% |
    | 15 | 83% | 100% |

    - With shuffling off, the timing column drops to about the different-times numbers.
    - Most catches are `medium`, not `high`.
    - Honest students get about 0.2 false flags per room on average (17% of rooms have at least one, at most 3).
    - Results are hints for the teacher, not proof, and no flag does not mean no copying.
  - The monitor has a "วิเคราะห์การลอก" button.

### D9. Backups (`config/backup.php`)
- Scheduled daily to the `google` disk (`GOOGLE_DRIVE_*`), kept for up to 2 years.
- **Archives are encrypted** with `BACKUP_ARCHIVE_PASSWORD`. Without it they are written unencrypted, so every server must set it.
- **Excluded**: `.env*`, `auth.json`, `storage/*.key`, `storage/logs`, `storage/framework`, `.git`, `vendor`, `node_modules`. Keep `public/uploads` in: question images are not in git, so backups are their only copy.
- **Restoring needs two things that are not in the archive**: the password and a copy of `.env`. Store them separately.
- To test without touching Google Drive, override `backup.backup.destination.disks` with a local disk and run `backup:run --only-to-disk`.

### E. Exam Import Engines
1. **Google Forms Import (`App\Http\Controllers\GoogleFormController`)**:
   - **Public Link Parser (No OAuth Required)**: Parses public `docs.google.com/forms/.../viewform` or `forms.gle` links via `FB_PUBLIC_LOAD_DATA_` scraping, extracting questions, choices, images, and scores (defaulting to 1 point).
   - **No Google account connection**: the OAuth flow was removed, so only forms shared with "anyone with the link" can be imported, and teachers pick answer keys by hand afterwards. `google/apiclient` stays because Google Drive backups need it (`GOOGLE_DRIVE_*`).
2. **Microsoft Word (`.docx`) Import (`App\Services\WordExamParserService` & `WordImportController`)**:
   - Parses `.docx` files (`word/document.xml` + `word/_rels/document.xml.rels`).
   - Supports multi-line and inline choices (`ก. ข. ค. ง.`, `A. B. C. D.`, `1) 2) 3) 4)`).
   - Detects answer keys via bold/highlighted choices, inline `เฉลย:`, or trailing answer tables.
   - Extracts embedded images universally across DrawingML (`<a:blip>`), VML (`<v:imagedata>`), and Word Shapes into `public/uploads/questions/`.

### F. Cloudflare Tunnel & Mobile Blank-Screen Protection
- **`App\Providers\AppServiceProvider`**:
  - Forces `URL::forceScheme('https')` only when `APP_URL` is `https://`, so a server on plain HTTP still works. Session cookies follow the same rule.
  - Disables `public/hot` (`Vite::useHotFile(storage_path('hot_disabled'))`) on non-localhost hosts, preventing mobile white-screen bugs.
  - CSRF is **enforced on all routes** (no exemptions). Raw `fetch()` calls must spread `csrfHeaders()` from `resources/js/lib/csrf.ts`, which reads the fresh `XSRF-TOKEN` cookie (the `<meta name="csrf-token">` goes stale after login in Inertia). Inertia `router.*` calls handle CSRF automatically.
- **`bootstrap/app.php`**:
  - `App\Http\Middleware\TrustConfiguredProxies` trusts `X-Forwarded-*` only from `TRUSTED_PROXIES` (default: this machine, which covers nginx and cloudflared). This gives Tunnel visitors https links per request.
  - `App\Http\Middleware\SecurityHeaders` adds frame, sniffing, referrer, and HSTS headers.

## 4. Key Directory Map
- `docs/DEPLOYMENT.md` & `docs/env.production.example` — Server installation guide. Keep them current when deployment needs change.
- `app/Http/Controllers/ExamController.php` — Student join, exam taking, autosave, anti-cheat logging, grading, teacher monitor, and Excel export.
- `app/Http/Controllers/FormController.php` — Form CRUD, image upload, auto `ExamSession` provisioning, and link sharing.
- `app/Http/Controllers/GoogleFormController.php` — Public-link Google Form importer.
- `app/Http/Controllers/WordImportController.php` & `app/Services/WordExamParserService.php` — Word `.docx` exam & image parser.
- `resources/js/pages/exams/join.tsx` — Student registration page (11-digit numeric validation).
- `resources/js/pages/exams/show.tsx` — Student exam-taking interface with anti-cheat sensors & autosave queue.
- `resources/js/pages/exams/monitor.tsx` — Real-time teacher proctoring dashboard (Echo + 3s auto-sync).
- `resources/js/pages/forms/list.tsx` & `edit.tsx` — Form management, Word/Google import dialogs, and QR Code share modal.
- `resources/views/privacy-policy.blade.php` & `terms-of-service.blade.php` — Public legal pages using `resources/views/layouts/app.blade.php`.
  - `App\Http\Controllers\LegalPageController` sets `$backUrl`, so the back buttons return to the page the visitor came from (same site only).
  - The privacy policy states concrete facts about retention, backups, encryption, and collected data. Update it when any of those change.
