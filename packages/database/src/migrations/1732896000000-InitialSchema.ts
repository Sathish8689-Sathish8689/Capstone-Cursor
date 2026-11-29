import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Initial schema for SQLite (node:sqlite).
 * Logical model matches architecture §6 and impl-plan §3.3–§3.6.
 * PostgreSQL-only syntax (extensions, gen_random_uuid, jsonb, arrays, GIN)
 * is represented with SQLite types: varchar ids, JSON text, integer flags.
 */
export class InitialSchema1732896000000 implements MigrationInterface {
  name = 'InitialSchema1732896000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" varchar(36) NOT NULL,
        "email" varchar(320) NOT NULL,
        "password_hash" text NOT NULL,
        "display_name" varchar(100),
        "picture_key" varchar(512),
        "version" integer NOT NULL DEFAULT 1,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        "updated_at" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_users_email_lower" ON "users" (LOWER("email"))`,
    );

    await queryRunner.query(`
      CREATE TABLE "sessions" (
        "id" varchar(36) NOT NULL,
        "user_id" varchar(36) NOT NULL,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        "last_activity_at" datetime NOT NULL,
        "csrf_secret" text NOT NULL,
        "metadata" text,
        CONSTRAINT "PK_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sessions_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_sessions_last_activity_at" ON "sessions" ("last_activity_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sessions_user_id" ON "sessions" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "user_preferences" (
        "user_id" varchar(36) NOT NULL,
        "appearance" varchar(16) NOT NULL DEFAULT 'system',
        "time_zone" varchar(64) NOT NULL,
        "date_format" varchar(32) NOT NULL DEFAULT 'DD/MM/YYYY',
        "time_format" varchar(16) NOT NULL DEFAULT '12-hour',
        "mute_reminder_due" integer NOT NULL DEFAULT 0,
        "version" integer NOT NULL DEFAULT 1,
        CONSTRAINT "PK_user_preferences" PRIMARY KEY ("user_id"),
        CONSTRAINT "FK_user_preferences_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" varchar(36) NOT NULL,
        "owner_id" varchar(36) NOT NULL,
        "name" varchar(50) NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        "updated_at" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "PK_categories" PRIMARY KEY ("id"),
        CONSTRAINT "FK_categories_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_categories_owner_name_lower" ON "categories" ("owner_id", LOWER("name"))`,
    );

    await queryRunner.query(`
      CREATE TABLE "tasks" (
        "id" varchar(36) NOT NULL,
        "owner_id" varchar(36) NOT NULL,
        "title" varchar(200) NOT NULL,
        "description" text,
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        "priority" varchar(16) NOT NULL DEFAULT 'medium',
        "category_id" varchar(36),
        "due_date" date,
        "due_time" time,
        "archived" integer NOT NULL DEFAULT 0,
        "recurrence_frequency" varchar(16),
        "recurrence_interval" integer,
        "recurrence_weekdays" text,
        "recurrence_end_date" date,
        "series_id" varchar(36),
        "occurrence_key" text,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        "updated_at" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "PK_tasks" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tasks_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_tasks_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_tasks_series_occurrence" ON "tasks" ("series_id", "occurrence_key") WHERE "series_id" IS NOT NULL AND "occurrence_key" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_list_by_due" ON "tasks" ("owner_id", "archived", "due_date")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_filter_status" ON "tasks" ("owner_id", "archived", "status")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_filter_priority" ON "tasks" ("owner_id", "archived", "priority")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_filter_category" ON "tasks" ("owner_id", "archived", "category_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_overdue_worker" ON "tasks" ("due_date") WHERE "status" = 'pending' AND "archived" = 0`,
    );

    await queryRunner.query(`
      CREATE TABLE "subtasks" (
        "id" varchar(36) NOT NULL,
        "task_id" varchar(36) NOT NULL,
        "title" varchar(200) NOT NULL,
        "description" text,
        "completed" integer NOT NULL DEFAULT 0,
        "due_at" datetime,
        "sort_order" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_subtasks" PRIMARY KEY ("id"),
        CONSTRAINT "FK_subtasks_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_subtasks_task_id" ON "subtasks" ("task_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "checklist_items" (
        "id" varchar(36) NOT NULL,
        "task_id" varchar(36) NOT NULL,
        "text" varchar(500) NOT NULL,
        "completed" integer NOT NULL DEFAULT 0,
        "sort_order" integer NOT NULL DEFAULT 0,
        CONSTRAINT "PK_checklist_items" PRIMARY KEY ("id"),
        CONSTRAINT "FK_checklist_items_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_checklist_items_task_id" ON "checklist_items" ("task_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "reminders" (
        "id" varchar(36) NOT NULL,
        "task_id" varchar(36) NOT NULL,
        "remind_at" datetime NOT NULL,
        "offset_from_due_minutes" integer NOT NULL,
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        CONSTRAINT "PK_reminders" PRIMARY KEY ("id"),
        CONSTRAINT "FK_reminders_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_reminders_pending_remind_at" ON "reminders" ("remind_at") WHERE "status" = 'pending'`,
    );

    await queryRunner.query(`
      CREATE TABLE "notifications" (
        "id" varchar(36) NOT NULL,
        "user_id" varchar(36) NOT NULL,
        "type" varchar(32) NOT NULL,
        "task_id" varchar(36),
        "dedupe_key" varchar(256) NOT NULL,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        "read_at" datetime,
        CONSTRAINT "PK_notifications" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_notifications_dedupe_key" UNIQUE ("dedupe_key"),
        CONSTRAINT "FK_notifications_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_notifications_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_notifications_user_id" ON "notifications" ("user_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "auth_tokens" (
        "id" varchar(36) NOT NULL,
        "user_id" varchar(36) NOT NULL,
        "purpose" varchar(32) NOT NULL,
        "token_hash" varchar(64) NOT NULL,
        "expires_at" datetime NOT NULL,
        "target_email" varchar(320),
        "consumed_at" datetime,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "PK_auth_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "FK_auth_tokens_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_auth_tokens_token_hash" ON "auth_tokens" ("token_hash")`,
    );

    await queryRunner.query(`
      CREATE TABLE "job_runs" (
        "id" varchar(36) NOT NULL,
        "job_type" varchar(64) NOT NULL,
        "partition_key" varchar(256) NOT NULL,
        "run_key" varchar(256) NOT NULL,
        "status" varchar(16) NOT NULL DEFAULT 'pending',
        "completed_at" datetime,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        CONSTRAINT "PK_job_runs" PRIMARY KEY ("id"),
        CONSTRAINT "uq_job_runs_ledger" UNIQUE ("job_type", "partition_key", "run_key")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sse_outbox" (
        "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        "user_id" varchar(36) NOT NULL,
        "event_type" varchar(64) NOT NULL,
        "payload" text NOT NULL,
        "created_at" datetime NOT NULL DEFAULT (datetime('now')),
        "published_at" datetime,
        CONSTRAINT "FK_sse_outbox_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_sse_outbox_publish" ON "sse_outbox" ("published_at", "id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sse_outbox_user_id" ON "sse_outbox" ("user_id", "id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "series_skipped_occurrences" (
        "series_id" varchar(36) NOT NULL,
        "occurrence_key" text NOT NULL,
        "skipped_at" datetime NOT NULL,
        CONSTRAINT "PK_series_skipped_occurrences" PRIMARY KEY ("series_id", "occurrence_key")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "series_skipped_occurrences"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sse_outbox"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "job_runs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "auth_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notifications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reminders"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "checklist_items"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "subtasks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tasks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "categories"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_preferences"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "sessions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
  }
}
