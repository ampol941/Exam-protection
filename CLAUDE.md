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

# Docker (Apache + PHP 8.3, MySQL 8.0, scheduler). Settings live in .env.docker (from .env.docker.example).
docker compose up -d --build
```
- **Docker notes** (`Dockerfile`, `compose.yaml`, `docker/`):
  - The build stage needs PHP and Node, because the Wayfinder Vite plugin runs `php artisan wayfinder:generate` during `npm run build`.
  - `docker/entrypoint.sh` refuses to start without `APP_KEY`, waits for the database, runs migrations only in `app` (`RUN_MIGRATIONS=true`), and caches config, routes, and events. It does not cache views: `view:cache` fails on Laravel's own exception views.
  - Artisan runs as `www-data`, so files under `storage/` stay writable by Apache.
  - MySQL uses `mysql_native_password`, because the image's `mysqldump` comes from MariaDB.

## 3. Core Architecture & Custom Features

### A. Dual Authentication Guards (`config/auth.php`)
1. **`web` Guard (`App\Models\User`)**: Teachers/Owners who create forms, import exams, and monitor sessions.
2. **`student` Guard (`App\Models\ExamParticipant`)**: one sitting of one exam. Never logged in directly; `ExamController::showJoin` logs it in when a student enters an exam.
   - Protected by `App\Http\Middleware\EnsureExamStudent`, which verifies both `auth()->guard('student')->check()` and that `$currentStudent->exam_session_id === $examId`.

3. **`student_account` Guard (`App\Models\Student`)**: student accounts, logged in with `student_number` + password at `/student/login`.

### B. Student Accounts & Entering Exams
- **Classrooms** (`App\Models\Classroom`) are shared by all teachers. Teachers add them inline in the form editor (`ClassroomSelect.tsx` → `POST /forms/classrooms`); admins rename/delete them in `/admin`. Names are normalized with `Classroom::normalizeName()`.
  - Each classroom has a `name` (e.g. `ชอธ.`) and an optional `room` (e.g. `3/1`). `room` is stored as `''` rather than null so the `(name, room)` unique index holds.
  - Show and store `label` (`ชอธ. 3/1`) everywhere: lists, the student dashboard, and `exam_participants.room`, which feeds the monitor and Excel exports (`ชั้น/ห้อง`). `Classroom::options()` sorts lists naturally (3/2 before 3/10).
- **Assigning**: a form is assigned to classrooms through the `classroom_form` pivot (`classroom_ids` on form store/update). An unassigned form cannot be sat by anyone.
- **Students self-register** at `/student/register` (`StudentAuthController`): `student_number` (11–20 digits, unique), first/last name (no digits), a classroom from the list, and their own password (min 8). Anyone can register any number, so admins delete wrong accounts and reset passwords in `/admin` (`StudentResource`).
- **Dashboard** `/student` (`StudentDashboardController`, `resources/js/pages/student/dashboard.tsx`) shows the student's details and their classroom's exams, split into not-yet-taken and taken.
- **Entering an exam is login-only**. `GET /exams/{exam}/join` (`ExamController::showJoin`):
  - Redirects guests to `/student/login`, then back via `redirect()->intended()`.
  - Refuses students outside the form's classrooms, in-app browsers, and new participants after results are released.
  - Creates or reuses the `ExamParticipant` for that student, copying name, number, and classroom name as `room`. With retakes (D12) a student has one participant per round (`attempt`), and join goes to the latest round.
  - Claims a pre-account participant with the same number. Then it logs the `student` guard in.
- **Exam sessions** are still created automatically: `FormController::ensureDefaultExamSession(Form $form)` keeps one `ExamSession` (10-year window) per form, and `ExamController::ensureExamOpen()` is a no-op.
- Deleting a student account keeps their results (`student_id` becomes null).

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
- **Log only, never pause** (teacher feedback, 2026-11-11):
  - `POST /exams/{exam}/cheat` (`ExamController::cheat`) records an `exam_participant_cheats` row and broadcasts `ParticipantUpdated` with `cheat_count`. The student keeps their status and goes on with the exam. There is no overlay and no forced fullscreen exit.
  - `show.tsx` reports with `fetch` + `keepalive` (never `router.post`, which would reload the exam page). The client sends one report per type every 10s.
  - The server also ignores the same type within `CHEAT_DEDUPE_SECONDS` (10s).
  - Teachers see the "ตรวจพบการโกง N คน" chip and the cheat column and history in the monitor. They can still ban ("บล็อก") a student who is taking the exam and has cheat reports.

- **Theme**: the exam page has a light/system/dark toggle (`resources/js/components/exams/ExamTheme.tsx`), saved in `localStorage`. Use theme palette colors on this page, not hard-coded ones. Question images keep a white background in every theme, because transparent images often contain black text.

### D2. Per-Student Shuffling (Anti-Copy)
- Controlled per form by `forms.shuffle_questions` and `forms.shuffle_choices` (both default `true`). Teachers toggle them in `resources/js/components/forms/ShuffleSettings.tsx`, which is shown on the create and edit pages. With `shuffle_questions` off, questions follow `questions.order`.
- **Paused students** (only rows paused before cheats became log-only; nothing sets `paused` any more) can only return through `allowCheat`; `startExam` leaves them paused.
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
- `App\Services\ExamTimeService` computes deadlines live as `started_at + limit`, so changing the limit takes effect immediately. Per-student and whole-room time extensions were removed on 2026-11-10; teachers raise the limit instead.
- **Server-side enforcement** (`ExamController`):
  - `showExam`/`startExam` finalize overdue students.
  - `autosave`/`submit` reject new answers after `GRACE_SECONDS` (**180s**) past the deadline; `showExam`/`startExam` also wait out the grace so answers queued offline can still be flushed.
  - After the deadline, submit no longer requires every question to be answered.
  - `monitor` and exports sweep abandoned overdue students via `finalizeOverdueParticipants()`.
- **Client** (`show.tsx`):
  - Counts down with a server clock offset (`server_now`).
  - Polls `GET /exams/{exam}/time` every 15s to pick up limit changes and shows a notice when time is added.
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
- **Guard modal**: `InAppBrowserGuard.tsx` is a non-dismissible modal on the student login, register, and dashboard pages and on `show.tsx`. It offers an Android Chrome `intent://...;package=com.android.chrome;S.browser_fallback_url=...;end` button, copy-link, and ... menu instructions.
- **Join is blocked too, not just start**: the student session cookie would stay in the in-app browser, and re-joining in Chrome fails because the student number is unique per exam.
- **Server backstop**: `storeJoin` and `startExam` reject in-app user agents.

### D8. One Question per Page
- **One question per page** (`show.tsx`):
  - Only `questions[currentIndex]` is rendered, with prev/next buttons and a numbered grid (green = answered).
  - The current index is kept in `sessionStorage`, so a refresh returns to the same question.
  - The goal is that one screenshot shows a single question, and question order is shuffled per student.
- **`answered_at`**: `exam_participant_questions.answered_at` records when an answer last changed. It is set in `syncAnswersFromPayload` only when the answer actually changes.
- The answer-similarity analysis was removed on 2026-11-10.

### D9. Backups (`config/backup.php`)
- Scheduled daily to the `google` disk (`GOOGLE_DRIVE_*`), kept for up to 2 years.
- **Archives are encrypted** with `BACKUP_ARCHIVE_PASSWORD`. Without it they are written unencrypted, so every server must set it.
- **Excluded**: `.env*`, `auth.json`, `storage/*.key`, `storage/logs`, `storage/framework`, `.git`, `vendor`, `node_modules`. Keep `public/uploads` in: question images are not in git, so backups are their only copy.
- **Restoring needs two things that are not in the archive**: the password and a copy of `.env`. Store them separately.
- To test without touching Google Drive, override `backup.backup.destination.disks` with a local disk and run `backup:run --only-to-disk`.

### D10. E-Learning Courses (Phases 1–3, 2026-11-11)
- **Structure**:
  - `AcademicTerm` (one `is_current`) and `Subject` (unique `code`, shared by all teachers) are managed in `/admin`.
  - `Course` belongs to a subject, a term, and an owner, with `status` `draft` / `published` / `archived`.
  - The owner is the teacher who teaches the course. Teachers see and manage only courses they own.
  - Admins reassign teachers in `/admin/courses` (`CourseResource`), one at a time or with a bulk action. Changing `owner_id` also moves the course's exam forms (`forms.owner_id`, `exam_sessions.teacher_id`) through `Course::booted`, so the new teacher can monitor and grade them.
  - `CourseSection` → `CourseItem`, which is polymorphic through the morph map in `AppServiceProvider`: `lesson` → `Lesson`, `exam` → `ExamSession`, `assignment` → `Assignment`. Attachments can also belong to a `submission` (`AssignmentSubmission`).
- **Enrollment** (`App\Services\CourseEnrollmentService`):
  - Teachers assign classrooms (`classroom_course`), and every student in them gets an `enrollments` row.
  - `Student::booted` enrolls new or moved students into their classroom's non-archived courses.
  - Removing a classroom deletes only enrollments with `source = classroom` from that classroom. Moving class keeps old enrollments as history.
- **Access** (`App\Services\StudentAccess`):
  - Students see enrolled, non-draft courses and only published items.
  - A student can sit an exam if the form is assigned to their classroom **or** it is a published item in one of their courses. `showJoin` and the dashboard both use this.
  - An exam can be in only one course (unique `itemable_type, itemable_id`).
- **Lessons**:
  - Content is plain text, rendered escaped (`RichText.tsx`, which links http(s) URLs). Do not render lesson HTML.
  - `video_url` must be http(s). YouTube links embed via `youtube-nocookie.com` (`Lesson::youtubeEmbedUrl`).
  - Files go in `attachments` on the private `local` disk (`storage/app/private/lessons/{id}`) with content-based extensions, up to 10 files of 20 MB each.
  - `AttachmentController` serves files only to the course owner or enrolled students whose lesson is published. PDFs and images open inline; everything else downloads.
  - Deleting a lesson, section, or course removes its files through model events. Removing an exam item never deletes the exam.
- **Progress** (`App\Services\CourseProgressService`): a lesson counts once it is marked complete (`lesson_progress.completed_at`), and an exam counts once the participant is `finished`.
- **Routes**:
  - Teachers: `/courses/*` under `auth:web` with `scopeBindings()`. Lesson updates use POST, because they are multipart.
  - Students: `/student/courses/{course}` and `/student/courses/{course}/lessons/{lesson}`.
  - Archived courses are read-only for students.
- **Assignments (phase 2)**:
  - `Assignment` is a `CourseItem` of type `assignment`, with `max_score`, `due_at` (Asia/Bangkok), `allow_late`, and instruction files.
  - Students submit text and/or up to 5 files (`StudentAssignmentController`, row-locked). They can resubmit until graded, or until the deadline when `allow_late` is off.
  - Teachers grade one student at a time (`AssignmentController`, `/courses/{course}/assignments/{assignment}`). `score: null` returns the work for resubmission.
  - Submission files are visible only to the owner student and the course teacher (`AttachmentController`).
  - `AttachmentStorage` holds the shared file rules (20 MB each, content-based extension, private disk).
- **Gradebook (phase 2)** (`App\Services\GradebookService`, `GradebookController`, `/courses/{course}/grades`):
  - Each column is a `grade_items` row. Assignment and exam columns are created and removed by `CourseItem` events. `manual` columns store their scores in `grades`.
  - Each column has `points` (its weight), defaulting to the source's full score. A column contributes `score / max × points`, and missing scores count as 0.
  - The grade comes from the percentage of total points, on the vocational scale `GradebookService::SCALE` (80→4 … <50→0).
  - `course_grade_overrides` holds special results that replace the computed grade (ขร. มส. มผ. ผ. ถ.).
  - Excel export uses `toBrowser()`, so tests must not hit it in-process.
  - Students see item scores right away, with exam scores following the form's `show_score_immediately` / release rules. They see the total and grade only after `courses.grades_released_at` is set.
- **Attendance (phase 3)** (`AttendanceController`, `App\Services\AttendanceService`, `/courses/{course}/attendance`):
  - A roll book: rows are students, columns are `attendance_sessions`.
  - A new session marks every enrolled student `present`. Tapping a cell cycles present → late → absent → leave.
  - present and late count as attended. Under 80% (`MIN_PERCENT`) is flagged "เสี่ยง มส." on the attendance page, the gradebook, and the student course page.
  - The teacher sets มส. in the gradebook. It is never applied automatically.
- **Announcements (phase 3)**: per course, teacher only (`AnnouncementController`). They appear on the student course page and notify students.
- **Discussion board (phase 3)** (`DiscussionController`, `/discuss/{course}`):
  - Shared by the course owner (guard `web`) and enrolled students (guard `student_account`). `App\Support\CurrentActor` returns whichever is logged in.
  - Authors are polymorphic (`user` / `student` in the morph map).
  - Teachers pin, lock, and delete; authors delete their own posts. Archived courses are read-only.
- **Notifications (phase 3)**:
  - `App\Notifications\CourseActivity` uses the database channel only and is **not queued**, because no queue worker runs.
  - `App\Services\CourseNotifier` notifies students only for `published` courses. URLs are relative paths (`route(..., false)`), because the site is reached by several hosts.
  - Triggers: an announcement, an item becoming visible (`CourseItem::saved`), a graded or returned assignment, the first grade release, a new thread (student → teacher, teacher → students), and a reply (to the thread author, plus the teacher when a student replies).
  - The bell (`NotificationBell.tsx`) reads the shared prop `notifications`. `POST /notifications/{id}/open` only redirects to internal paths.
  - Read notifications older than 90 days are pruned daily (`routes/console.php`).
- **Tests**: `actingAs($student, 'student_account')` switches the default guard. Afterwards, use `actingAs($teacher, 'web')`.
- **Not done yet**: co-teachers, self-enrollment with a key, file attachments in the forum, and email/LINE notifications.

### D11. Importing Students & Subjects (Phase 4, 2026-11-11)
- **Where**: the admin page `/admin/import-data` (`App\Filament\Pages\ImportData`), or `php artisan import:data students|subjects file.xlsx [--dry-run] [--no-update] [--no-create-classrooms]`.
- **Two steps**: "ตรวจไฟล์" (`analyze`, saves nothing), then "นำเข้า" (`apply`).
  - The import re-reads and re-checks the uploaded file on the server. It never trusts Livewire state, and `storedPath` must match `imports/<file>`.
  - Bad rows are skipped and reported with their real Excel row number (`preserveEmptyRows`). Re-importing the same file is idempotent.
- **Reader** (`App\Services\Import\SpreadsheetImport`):
  - Formats: `.xlsx` and `.csv` only (`.xls` is refused with instructions). Windows-874 CSV is converted to UTF-8, and the delimiter is guessed.
  - The header row is found within the first 15 rows, from Thai or English aliases (`columns()`). The limit is 5,000 rows.
- **Students** (`StudentImport`, matched by `student_number`):
  - Name prefixes are stripped, and one "ชื่อ-นามสกุล" column is split into first and last name.
  - The class comes from one "ชั้น/ห้อง" column (`ชอธ.3/1` → name `ชอธ.`, room `3/1`) or from separate `ชั้น` + `ห้อง` columns. Missing classrooms are created by default.
  - Existing students get their name and class updated, never their password. A class change re-enrolls them through `Student::booted`.
  - New students are created with `password = null`.
- **Claiming an imported account**: `/student/register` with an imported number takes `StudentAuthController::claimImported`.
  - First and last name must match, ignoring prefix, spaces, and case. The password is then set atomically (`whereNull('password')`), and the classroom from the file is kept.
  - Logging in without a password shows how to claim. Anyone who knows a classmate's number and name could claim that account first; admins reset it in `/admin`.
- **Subjects** (`SubjectImport`, matched by `code`): `ท-ป-น` like `1-2-2` sets theory hours, practice hours, and credits. Blank cells keep existing values.

### D12. Retakes / สอบแก้ (2026-11-11)
- **Settings**:
  - `forms.pass_score` (points; null = no retakes, old behaviour) and `forms.max_retakes` (1–5, default 1), edited in `RetakeSettings.tsx`.
  - `pass_score` must not exceed the form's total points (`FormController::validatePassScore`).
- **Rounds**:
  - Each round is its own `ExamParticipant`, with `attempt` 1 = first sitting. Unique indexes are `(exam_session_id, student_id, attempt)` and `(exam_session_id, number, attempt)`.
  - A round has its own answers, timer, cheat log, and a fresh question shuffle.
- **Counted score** (`App\Services\ExamAttemptService::effectiveScore`): max(first-round score, each retake score capped at `pass_score`). For example 5→9 counts 6, and 5→4 keeps 5.
  - Use `ExamAttemptService::summaries()` wherever a student's exam score matters: the gradebook, the student dashboard, the monitor result column, and the summary export. Never read `exam_participants.score` across rounds directly.
- **Who may retake** (`retakeBlocker`):
  - The teacher has opened retakes (`exam_sessions.retake_opened_at`, monitor button `POST /exams/{exam}/retake/open|close`).
  - The latest round is finished, and the counted score is below `pass_score`.
  - No essay answers are pending grading, and rounds remain.
  - Account students only. The session's participant must belong to the logged-in `student_account`.
- **Flow**:
  - The result page shows a "สอบแก้" button, which posts `POST /exams/{exam}/retake`. It creates the next round under a row lock and logs the `student` guard into it.
  - `startExam` lets retake rounds start after results are released, but refuses them once retakes are closed.
- **Answer key**:
  - Opening retakes sets `allow_answer_review = false` and notifies failing students.
  - While retakes are open, `showResult` never sends the review, and `releaseResults` ignores `show_answers`. Retakes reuse the same questions.
- **Monitor**:
  - Rows show a round badge and "ผล (คะแนนที่ใช้)".
  - `?result=failed` lists only the latest round of students who have not passed.
  - `retakeSettings` is polled alongside `participants`.

### D13. Satisfaction Survey Link (2026-11-26)
- The Google Form URL comes from `config('services.feedback_form.url')` (`FEEDBACK_FORM_URL`, defaulting to the college survey). An empty value hides it everywhere.
- `HandleInertiaRequests::feedbackUrl()` shares it as `feedbackUrl`, but only if it starts with http(s).
- It appears in four places, through `resources/js/components/FeedbackPrompt.tsx`:
  - a "แบบสอบถาม" button in `Navbar` (desktop and drawer)
  - a prompt card on the student dashboard
  - a prompt card on the teacher form list
  - a prompt card on the exam result page
- The cards hide for 3 days on "ไว้ทีหลัง" and stay hidden once opened, until the URL changes (`localStorage`).
- Never show it on `exams/show.tsx`: switching to the form would be logged as a cheat.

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
- `resources/js/pages/student/*` — Student login, registration, dashboard, and course/lesson pages.
- `app/Http/Controllers/CourseController.php`, `CourseContentController.php`, `StudentCourseController.php`, `AttachmentController.php` & `resources/js/pages/courses/*`, `pages/discussions/*` — E-Learning courses (D10).
- `resources/js/pages/exams/show.tsx` — Student exam-taking interface with anti-cheat sensors & autosave queue.
- `resources/js/pages/exams/monitor.tsx` — Real-time teacher proctoring dashboard (Echo + 3s auto-sync).
- `resources/js/pages/forms/list.tsx` & `edit.tsx` — Form management, Word/Google import dialogs, and QR Code share modal.
- `resources/views/privacy-policy.blade.php` & `terms-of-service.blade.php` — Public legal pages using `resources/views/layouts/app.blade.php`.
  - `App\Http\Controllers\LegalPageController` sets `$backUrl`, so the back buttons return to the page the visitor came from (same site only).
  - The privacy policy states concrete facts about retention, backups, encryption, and collected data. Update it when any of those change.
