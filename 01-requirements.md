# Task Management Application — Requirements

| Field | Value |
| --- | --- |
| Project | Task Management Application |
| Use case | Task Management Application |
| SDLC phase | Step 1 — Requirements |
| Status | Approved — conflicts, inferences, and open items reconciled; architecture alignment R13–R14 applied |
| Approved by | Human reviewer |
| Initial approval date | 2026-11-29 |
| Reconciliation approval | R1–R12 with refinements (0% completion when zero active tasks; Monday first day of week; default date format DD/MM/YYYY; password minimum 15 characters) |
| Architecture alignment | R13–R14 approved 2026-11-29 (auth-only transactional email; user-initiated session activity) |
| Source | JIRA user story and acceptance criteria AC-01 through AC-17, refined by human clarifications Q1 through Q52 and resolutions R1–R14 |

This document is the approved Step 1 requirements baseline. Conflicts C-1 through C-5, inferences I-1 through I-10, and open items O-01 through O-27 are resolved and absorbed into the requirements below. Section 9 records the reconciliation map, including architecture-alignment resolutions R13–R14.

## 1. User story

**Title:** Task Management Application

As a user, I want to create, view, edit, delete, organize, prioritize, schedule, and track my tasks, so that I can manage my daily activities efficiently and complete my tasks on time, and I want appearance to be shown.

## 2. Source labels

| Label | Meaning |
| --- | --- |
| JIRA | Original user story or acceptance criterion |
| Decision | Human clarification Q1 through Q52 |
| Resolution | Approved reconciliation R1 through R14 |
| JIRA + Decision | Original criterion made specific by a clarification |
| Decision + Resolution | Clarification made specific by R1–R14 |

## 3. Original acceptance criteria

| ID | Acceptance criterion |
| --- | --- |
| AC-01 | Users can create, view, edit, delete, and mark tasks as completed or pending. |
| AC-02 | Users can add task descriptions, due dates, priorities (High, Medium, Low), and categories. |
| AC-03 | Users can create and manage subtasks and checklists. |
| AC-04 | Users can set reminders and create recurring tasks. |
| AC-05 | Users can search, filter, and sort tasks by status, priority, category, and due date. |
| AC-06 | Users can view tasks in list and calendar formats. |
| AC-07 | Users can track pending, completed, and overdue tasks through a dashboard. |
| AC-08 | Users can archive and restore completed tasks. |
| AC-09 | Users can manage their profile and application preferences. |
| AC-10 | The application provides appropriate notifications, validations, and error messages. |
| AC-11 | Users can securely access and manage their tasks across supported devices. |
| AC-12 | System Default is the appearance option for new users. |
| AC-13 | The selected theme applies immediately across all application screens and components without a restart or reload. |
| AC-14 | The application saves the appearance preference and retains it across sessions and supported devices. |
| AC-15 | When System Default is selected, the theme updates when the device system appearance changes. |
| AC-16 | Styling, readability, visual contrast, and accessibility stay consistent across all three appearance options. |
| AC-17 | The application provides an error message if the selected appearance preference cannot be saved. |

Appearance, as specified in the JIRA story, offers three mutually exclusive radio buttons under Application Preferences: System Default, Light, and Dark. System Default follows the device theme. Light always uses Light Mode. Dark always uses Dark Mode.

## 4. Scope

### 4.1 In scope

The initial release is a responsive web application. An authenticated user manages private tasks, categories, profile, and preferences, including appearance. Auth-only transactional email is in scope for password reset and email-change verification (Resolution R13). The approved requirements in sections 5, 6, and 7 define the in-scope behavior.

### 4.2 Out of scope for the initial release

| Item | Origin |
| --- | --- |
| Sharing and collaboration | Decision Q52 |
| Attachments | Decision Q52 |
| Comments | Decision Q52 |
| External calendar integration | Decision Q52 |
| External email integration (other than auth-only transactional email in §4.1) | Decision Q52; Resolution R13 |
| Native mobile applications | Decision Q47, Q52 |
| Native desktop applications | Decision Q47, Q52 |
| Full offline operation | Decision Q40, Q52 |
| Product email notifications (reminders, overdue, marketing, and other non-auth messages) | Decision Q50; Resolution R13 |
| SMS notifications | Decision Q50 |
| External push notifications | Decision Q50 |
| Data export | Decision Q42 |
| User-facing audit history | Decision Q42 |
| More than one category on a task | Decision Q6 |
| More than one level of subtasks | Decision Q11 |
| More than five reminders on a task | Decision Q13 |
| Any role other than the standard user | Decision Q32 |
| Any in-application notification events other than reminder due and overdue | Resolution R4 |

## 5. Approved functional requirements

### 5.1 Access, profile, and preferences

| ID | Requirement | Origin |
| --- | --- | --- |
| FR-01 | A person can register, sign in, sign out, and reset a password using email and password. Each email address is unique. A password must contain at least 15 characters. Password reset is delivered by auth-only transactional email. | Decision Q31; Resolution R11, R13 |
| FR-02 | The application has one standard user role. An authenticated user can manage only that user’s tasks, categories, profile, and preferences. | Decision Q8, Q32; JIRA AC-11 |
| FR-03 | A user may have concurrent sessions on more than one device and can sign out. | Decision Q33 |
| FR-04 | A session ends after 30 minutes of inactivity. User-initiated authenticated activity counts as activity. SSE heartbeats, SSE connect or reconnect, and other keep-alive traffic do not count as activity. | Decision Q33; Resolution R11, R14 |
| FR-05 | The profile contains display name, email address, and an optional profile picture. The user can update the display name and profile picture. An email change requires verification delivered by auth-only transactional email. Profile pictures accept JPG, PNG, or WebP and are at most 2 MB. | JIRA AC-09; Decision Q28; Resolution R11, R13 |
| FR-06 | The user can request permanent account deletion. The application asks for confirmation and reauthentication with the user’s email and password before deletion. | Decision Q30; Resolution R6 |
| FR-07 | After that confirmed request, the application immediately deletes the user’s personal data and tasks. | Decision Q30, Q42; Resolution R5 |
| FR-08 | Application preferences include Appearance, time zone, date format, time format, and reminder notification preferences. Reminder notification preferences may mute reminder-due notifications only. Overdue notifications cannot be muted. | JIRA AC-09; Decision Q29; Resolution R4 |
| FR-09 | The user can configure a time zone. A new user’s default time zone is the browser or operating-system time zone. A date-only due date uses the end of that calendar day in the configured time zone. | Decision Q3, Q29; Resolution R11 |
| FR-10 | The initial language is English. Supported date formats include DD/MM/YYYY and MM/DD/YYYY. The default date format for a new user is DD/MM/YYYY. Supported time formats include 12-hour and 24-hour and are a saved user preference. The default time format for a new user is 12-hour. | Decision Q46; Resolution R11 |

### 5.2 Appearance

| ID | Requirement | Origin |
| --- | --- | --- |
| FR-11 | Appearance is located under Application Preferences. | JIRA |
| FR-12 | Appearance offers three mutually exclusive radio buttons: System Default, Light, and Dark. | JIRA |
| FR-13 | A new user starts on System Default. | JIRA AC-12 |
| FR-14 | System Default follows the operating-system appearance of the device currently showing the application. The value stored and synchronized is System Default. | JIRA AC-15; Decision Q36 |
| FR-15 | Light always displays Light Mode. Dark always displays Dark Mode. | JIRA |
| FR-16 | The selected theme applies immediately to every application screen, component, dialog, menu, form, notification, and currently open view, with no restart and no reload. | JIRA AC-13; Decision Q35, Q37 |
| FR-17 | The application saves the appearance preference and retains it across sessions and supported devices. | JIRA AC-14 |
| FR-18 | If the appearance preference cannot be saved, the application returns the interface to the previously saved preference, leaves that saved value unchanged, and shows a clear error message. | JIRA AC-17; Decision Q34 |
| FR-19 | System Default, Light, and Dark keep consistent styling, readability, visual contrast, and accessibility. | JIRA AC-16 |

### 5.3 Categories and tasks

| ID | Requirement | Origin |
| --- | --- | --- |
| FR-20 | The user can create, rename, and delete categories. A category belongs to its owner. Category names are unique per user using case-insensitive comparison and contain 1–50 characters after trimming. Deleting a category leaves its tasks uncategorized. | Decision Q6, Q32; Resolution R10 |
| FR-21 | A task has one category or no category. | Decision Q6 |
| FR-22 | A task contains a unique ID, title, description, status, priority, category, due date, reminders, recurrence configuration, subtasks, checklist items, creation timestamp, and last-updated timestamp. The application assigns the unique ID, creation timestamp, and last-updated timestamp. The user does not enter those three fields. | Decision Q1; JIRA AC-01, AC-02, AC-03, AC-04; Resolution R6 |
| FR-23 | Title is mandatory. The other user-entered task fields are optional, except that a recurring task requires a due date. Omitted status is stored as Pending. Omitted priority is stored as Medium. | Decision Q1; Resolution R2 |
| FR-24 | The user can create, view, edit, and permanently delete a task. Deletion requires confirmation. For a recurring series, the user can delete this occurrence or this occurrence and all future occurrences. Past occurrences remain unchanged. Confirmed deletion is permanent. | JIRA AC-01; Decision Q4; Resolution R8 |
| FR-25 | The user can mark a task Completed or Pending from either status, including when the task is completed. A completed task can also be edited, deleted, or archived. Archive is a separate flag, not a status. An archived task retains status Completed. | JIRA AC-01; Decision Q2, Q5; Resolution R1 |
| FR-26 | Priority is High, Medium, or Low. | JIRA AC-02 |
| FR-27 | A past due date is valid. | Decision Q51 |
| FR-28 | A pending task is overdue after its due date and time. For a date without a time, the cutoff is the end of that day in the user’s configured time zone. A task with no due date is never overdue. Completed and archived tasks are excluded from the overdue condition. A parent task becomes overdue only from its own due date; a subtask due date does not make the parent overdue. | JIRA AC-07; Decision Q3, Q22; Resolution R6 |

### 5.4 Subtasks and checklists

| ID | Requirement | Origin |
| --- | --- | --- |
| FR-29 | Subtasks and checklists are separate features. Checklist items belong to the parent task. A subtask has no child subtasks and no checklist. | JIRA AC-03; Decision Q9; Resolution R6 |
| FR-30 | A subtask has a title, an optional description, a completion status, and an optional due date. A subtask title contains 1–200 characters after trimming. | Decision Q10; Resolution R10 |
| FR-31 | A checklist item has text and a completion checkbox. Checklist text contains 1–500 characters after trimming. | Decision Q10; Resolution R10 |
| FR-32 | A task has one level of subtasks. Subtasks and checklist items can be reordered, and that order is retained. | Decision Q11 |
| FR-33 | Completing every subtask and checklist item leaves the parent status unchanged. | Decision Q12 |
| FR-34 | When the user completes a parent that still has an incomplete subtask or checklist item, the application shows a warning. The user can still complete the parent. | Decision Q12 |

### 5.5 Reminders and recurrence

| ID | Requirement | Origin |
| --- | --- | --- |
| FR-35 | The user can set up to five reminders on a task. Each reminder has a date and time and is delivered in the application. A reminder may be after the due date if the reminder time is still in the future. | JIRA AC-04; Decision Q13, Q50; Resolution R10 |
| FR-36 | Pending reminders are cancelled when the task is completed, deleted, or archived. | Decision Q14 |
| FR-37 | Rescheduling a task validates and updates the reminders affected by that change. After the update, any reminder that is no longer in the future is removed. Valid future reminders are kept. If any reminder is removed, the application shows a clear message. | Decision Q14, Q51; Resolution R3 |
| FR-38 | Restoring an archived task or returning a completed task to Pending allows reminders to be configured again. | Decision Q14 |
| FR-39 | Recurrence supports daily, weekly, monthly, and yearly patterns, with an optional end date. The end date is inclusive. Weekly recurrence requires the user to select one or more days of the week. Monday is the first day of the week for weekly calendar views and weekly recurrence. If a monthly or yearly occurrence would fall on a day that does not exist in that month, the occurrence uses the last day of that month. A recurring task requires a due date. | JIRA AC-04; Decision Q15; Resolution R2, R10 |
| FR-40 | The application creates the next occurrence from the recurrence schedule whether or not the previous occurrence is completed, and it prevents a duplicate occurrence. A new occurrence receives a copy of the reminder configuration as offsets relative to the new occurrence’s due date. | Decision Q16; Resolution R10 |
| FR-41 | The user can change one occurrence, or that occurrence and all future occurrences. Editing one occurrence leaves every other occurrence unchanged. Editing the selected occurrence and all future occurrences leaves earlier occurrences unchanged. | Decision Q17; Resolution R6 |

### 5.6 Views, dashboard, and archive

| ID | Requirement | Origin |
| --- | --- | --- |
| FR-42 | The user can view tasks in a list. | JIRA AC-06 |
| FR-43 | Search matches task title, description, and category name with case-insensitive partial matching. Search does not match subtask title, subtask description, or checklist text. | JIRA AC-05; Decision Q18; Resolution R6 |
| FR-44 | The user can filter by status, priority, category, and due date. Different filter types combine with AND. Multiple values of the same filter type combine with OR. Due-date filter values are Overdue, Today, Next 7 days, No due date, and Custom range. | JIRA AC-05; Decision Q19; Resolution R9 |
| FR-45 | The default sort is due date ascending, and tasks without a due date appear last for any due-date sort direction. The user can sort ascending or descending by status, priority, category, and due date. Priority ascending order is Low, Medium, High. Status ascending order is Pending, Completed. | JIRA AC-05; Decision Q20; Resolution R9 |
| FR-46 | Search, filter, and sort include pending and completed tasks. Archived tasks are excluded from those results. Subtasks are reached through the parent task. | Decision Q21 |
| FR-47 | The calendar provides monthly and weekly views. Monday is the first day of the week. A task with a due date appears on that due date. A task with no due date does not appear on the calendar. | JIRA AC-06; Decision Q23; Resolution R6, R10 |
| FR-48 | From the dashboard and the calendar, the user can view task details, edit a task, mark it completed or pending, and create a task. Creating a task from a calendar day pre-fills that day’s due date. | Decision Q24; Resolution R10 |
| FR-49 | The dashboard shows total active tasks, pending tasks, completed tasks, overdue tasks, upcoming tasks, and completion percentage. Active tasks are non-archived tasks with status Pending or Completed. Pending includes overdue tasks. Overdue is also shown as a separate count and is a subset of pending. Upcoming tasks are pending tasks that are not overdue and have a due date within the next 7 days in the user’s configured time zone. Completion percentage is completed ÷ active × 100. When active is zero, completion percentage is 0%. Archived tasks are excluded from all dashboard counts. | JIRA AC-07; Decision Q22; Resolution R6, R7 |
| FR-50 | Only a completed task can be archived. Archive is stored as a separate flag. Status remains Completed while archived. | JIRA AC-08; Decision Q25; Resolution R1 |
| FR-51 | Archived tasks are excluded from the default list, calendar, search results, and dashboard counts, and are available in an archive view. The archive view supports search, filter, and sort within archived tasks only. | Decision Q26; Resolution R9 |
| FR-52 | Restoring a task clears the archive flag, keeps status Completed, and returns the task to the normal list, applicable calendar views, search results, and dashboard counts. | JIRA AC-08; Decision Q27; Resolution R1 |

### 5.7 Feedback, validation, synchronization, and clients

| ID | Requirement | Origin |
| --- | --- | --- |
| FR-53 | The application shows success and failure feedback for task creation, editing, deletion, completion, archiving, restoration, profile updates, preference updates, and appearance changes. | JIRA AC-10; Decision Q49 |
| FR-54 | Error messages are understandable and actionable, and they exclude passwords, tokens, secrets, and other internal technical details. | Decision Q41, Q49 |
| FR-55 | Validation appears at the field and, where a form has more than one error, in a form-level summary. | Decision Q51 |
| FR-56 | A title contains 1–200 characters after whitespace is trimmed. A description contains at most 5,000 characters. Status, priority, category ownership, dates, future reminder times, recurrence settings including required due date for recurrence, email format, password minimum length, and appearance value are validated. | Decision Q51; Resolution R2, R11 |
| FR-57 | In-application notifications are limited to reminder due and overdue. An overdue notification is sent once when a pending task becomes overdue. Reminder notification preferences may mute reminder-due notifications only. Overdue notifications cannot be muted. Product email, SMS, and external push notifications are outside this release. Auth-only transactional email for password reset and email-change verification remains in scope per §4.1 and Resolution R13. | JIRA AC-10; Decision Q50; Resolution R4, R13 |
| FR-58 | While connected, the same account shows the same tasks, profile, and saved preferences on supported devices. A change becomes visible within five seconds under normal network conditions. | JIRA AC-11; Decision Q38 |
| FR-59 | Conflicting updates are detected by version. The application informs the user, retrieves the latest saved version, and lets the user review and retry. It does not silently overwrite the conflicting update. | Decision Q39 |
| FR-60 | When the network is unavailable, the application shows a message. Full offline operation is outside this release. | Decision Q40 |
| FR-61 | The initial release is a responsive web application for desktop, laptop, tablet, and smartphone browsers. Supported browsers are the last two major versions of Chrome, Edge, Firefox, and Safari on applicable operating systems. | Decision Q47; JIRA AC-11; Resolution R12 |
| FR-62 | Layouts work from 320 CSS pixels in width in portrait and landscape orientations. | Decision Q48 |

## 6. Approved non-functional requirements

| ID | Requirement | Origin |
| --- | --- | --- |
| NFR-01 | Communication is encrypted. Stored sensitive data is protected. Sensitive data includes credentials, personal information, tasks, reminders, and application preferences. | Decision Q41; JIRA AC-11 |
| NFR-02 | Passwords are stored as a secure one-way hash. Passwords, tokens, and secrets are excluded from logs and application responses. A password must contain at least 15 characters. | Decision Q41; Resolution R11 |
| NFR-03 | Every task, category, profile, and preference operation is authorized by ownership. | Decision Q8, Q32, Q41 |
| NFR-04 | The application meets WCAG 2.2 Level AA, including keyboard navigation, visible focus, accessible labels, screen-reader access, sufficient contrast, and accessible radio buttons for all three appearance options. | JIRA AC-16; Decision Q43, Q44 |
| NFR-05 | A user can store at least 1,000 tasks. | Decision Q45 |
| NFR-06 | Loading the task list, searching, and saving complete within two seconds under normal network conditions at the supported workload of at least 1,000 tasks per user. Normal network means typical broadband latency under that workload. Exact measurement method is left to architecture. | Decision Q45; Resolution R12 |
| NFR-07 | A theme change is visually applied within 200 milliseconds. | JIRA AC-13; Decision Q45 |
| NFR-08 | A connected change is visible on the user’s other devices within five seconds under normal network conditions as defined in NFR-06. | Decision Q38; Resolution R12 |
| NFR-09 | An inactive session expires after 30 minutes. User-initiated authenticated activity counts as activity. SSE heartbeats, SSE connect or reconnect, and other keep-alive traffic do not count as activity. | Decision Q33; Resolution R11, R14 |
| NFR-10 | Styling, readability, contrast, and accessibility remain consistent in System Default, Light, and Dark. | JIRA AC-16 |

## 7. Approved business rules

| ID | Rule | Origin |
| --- | --- | --- |
| BR-01 | Allowed task statuses are Pending and Completed, and the user may move between them. Archive is not a status. | Decision Q2; Resolution R1 |
| BR-02 | Default status is Pending. Default priority is Medium. | Decision Q1 |
| BR-03 | Allowed priorities are High, Medium, and Low. | JIRA AC-02 |
| BR-04 | Overdue is calculated. It includes a pending, non-archived task whose due date and time have passed, and it excludes completed and archived tasks and tasks with no due date. | Decision Q3, Q22; Resolution R6 |
| BR-05 | A date-only due date ends at the end of that day in the user’s configured time zone. | Decision Q3 |
| BR-06 | Confirmed task deletion is permanent. Recovery of a completed task is done by archive and restore. | Decision Q4, Q25, Q27 |
| BR-07 | A task has at most one category. | Decision Q6 |
| BR-08 | Subtasks are limited to one level. | Decision Q11 |
| BR-09 | Child completion does not change the parent status. | Decision Q12 |
| BR-10 | A task has at most five reminders. | Decision Q13 |
| BR-11 | The three appearance choices are mutually exclusive. New users start on System Default. | JIRA AC-12 |
| BR-12 | Each device resolves System Default from its own operating-system appearance. | Decision Q36 |
| BR-13 | A failed appearance save keeps the previously saved preference. | Decision Q34 |
| BR-14 | Filter types combine with AND. Values inside one filter type combine with OR. | Decision Q19 |
| BR-15 | The default order is due date ascending, with undated tasks last for any due-date sort direction. | Decision Q20; Resolution R9 |
| BR-16 | The next recurrence is created from the schedule and is not gated on completion of the prior occurrence. | Decision Q16 |
| BR-17 | A title is 1–200 characters after trimming. A description is at most 5,000 characters. | Decision Q51 |
| BR-18 | Only the owner can access that owner’s tasks and related personal data. | Decision Q8, Q32 |
| BR-19 | A recurring task requires a due date. | Resolution R2 |
| BR-20 | After a task is rescheduled, reminders that are no longer in the future are removed. | Resolution R3 |
| BR-21 | In-application notifications are reminder due and overdue once. Reminder preferences may mute reminder due only. | Resolution R4 |
| BR-22 | Confirmed account deletion is immediate. | Resolution R5 |
| BR-23 | Active tasks are non-archived Pending and Completed. Upcoming is pending, not overdue, due within 7 days. Completion percentage is completed ÷ active × 100, or 0% when active is zero. | Resolution R7 |
| BR-24 | Monday is the first day of the week. | Resolution R10 |
| BR-25 | Default date format for a new user is DD/MM/YYYY. Password minimum length is 15 characters. | Resolution R11 |

## 8. Traceability and AC validation

| Source | Requirements | Validation |
| --- | --- | --- |
| AC-01 | FR-22, FR-24, FR-25, BR-01 | Covered and testable |
| AC-02 | FR-21, FR-22, FR-26, BR-03 | Covered and testable |
| AC-03 | FR-29, FR-30, FR-31, FR-32, FR-33, FR-34 | Covered and testable |
| AC-04 | FR-35, FR-37, FR-39, FR-40, FR-41, BR-19, BR-20 | Covered and testable |
| AC-05 | FR-43, FR-44, FR-45, FR-46, BR-14, BR-15 | Covered and testable |
| AC-06 | FR-42, FR-47, BR-24 | Covered and testable |
| AC-07 | FR-28, FR-49, BR-04, BR-23 | Covered and testable |
| AC-08 | FR-50, FR-51, FR-52, BR-01 | Covered and testable |
| AC-09 | FR-05, FR-08, FR-09, FR-10 | Covered and testable |
| AC-10 | FR-53, FR-54, FR-55, FR-56, FR-57, BR-21 | Covered and testable |
| AC-11 | FR-02, FR-58, FR-61, NFR-01, NFR-03, NFR-06, NFR-08 | Covered and testable |
| AC-12 | FR-13, BR-11 | Covered and testable |
| AC-13 | FR-16, NFR-07 | Covered and testable |
| AC-14 | FR-17 | Covered and testable |
| AC-15 | FR-14, BR-12 | Covered and testable |
| AC-16 | FR-19, NFR-04, NFR-10 | Covered and testable |
| AC-17 | FR-18, BR-13 | Covered and testable |
| Story intent: organize | FR-20, FR-26, FR-32, FR-43, FR-44, FR-45, FR-50; Decision Q7 | Covered |
| Story intent: schedule | FR-09, FR-39, FR-47 | Covered |
| Story intent: appearance | FR-11 through FR-19 | Covered |

All 17 JIRA acceptance criteria are covered, consistent with clarifications Q1–Q52, and testable under the reconciled rules.

## 9. Reconciliation map

| Prior item | Resolution | Absorbed into |
| --- | --- | --- |
| C-1, I-2 | R1 — Archive is a separate flag; status stays Completed | FR-25, FR-50, FR-52, BR-01 |
| C-2, O-22 | R5 — Immediate deletion after confirmation and reauthentication | FR-07, BR-22 |
| C-3, O-15, O-16, O-17 | R4 — Notify reminder due and overdue once; mute reminders only | FR-08, FR-57, BR-21 |
| C-4, O-09 | R2 — Recurring tasks require a due date | FR-23, FR-39, FR-56, BR-19 |
| C-5, O-13 | R3 — Drop reminders that are no longer in the future; keep valid ones; message if any removed | FR-37, BR-20 |
| I-1 | R6 — Application assigns ID and timestamps | FR-22 |
| I-3, I-4, I-5 | R6 — No due date never overdue / not on calendar; parent overdue from parent due only | FR-28, FR-47, BR-04 |
| I-6 | R6 — Checklist on parent only | FR-29 |
| I-7 | R6 — Search excludes subtask and checklist text | FR-43 |
| I-8 | R6 — Edit-one vs edit-future as stated | FR-41 |
| I-9 | R6 — Reauthentication uses email and password | FR-06 |
| I-10, O-01, O-02, O-03 | R7 — Active, upcoming (7 days), completion %; 0% when active is zero | FR-49, BR-23 |
| O-04, O-05, O-06, O-07 | R9 — Sort orders, undated last, due-date filters, archive view search/filter/sort | FR-44, FR-45, FR-51, BR-15 |
| O-08, O-10, O-11, O-12, O-20, O-25, O-26 | R10 — Category rules; recurrence details; reminder copy/after-due; Monday week start; subtask/checklist limits; calendar pre-fill | FR-20, FR-30, FR-31, FR-35, FR-39, FR-40, FR-47, FR-48, BR-24 |
| O-14 | R8 — Delete this occurrence or this and future | FR-24 |
| O-18, O-19, O-21, O-23, O-24 | R11 — Defaults DD/MM/YYYY and 12-hour; unique email; password ≥15; activity baseline; JPG/PNG/WebP ≤2 MB | FR-01, FR-04, FR-05, FR-09, FR-10, NFR-02, NFR-09, BR-25 |
| O-27 | R12 — Last two major browser versions; normal network under ≤1,000-task workload; measurement method → architecture | FR-61, NFR-06, NFR-08 |
| Architecture alignment — email delivery for reset and email-change | R13 — Auth-only transactional email in scope; product email notifications remain out of scope | §4.1, §4.2, FR-01, FR-05, FR-57 |
| Architecture alignment — session activity | R14 — User-initiated authenticated activity only; SSE/keep-alive excluded | FR-04, NFR-09 |

No open conflicts, inferences, or open items remain for Step 1. R13–R14 align requirements with the approved architecture baseline.
