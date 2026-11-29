import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * WU-02 initial schema — architecture §6 + impl-plan §3.3–§3.6
 * (versions, series_skipped_occurrences, sse_outbox, job_runs).
 */
export class InitialSchema1732896000000 implements MigrationInterface {
  name = 'InitialSchema1732896000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pg_trgm"`);

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "email" character varying(320) NOT NULL,
        "password_hash" text NOT NULL,
        "display_name" character varying(100),
        "picture_key" character varying(512),
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_users_email_lower" ON "users" (LOWER("email"))`,
    );

    await queryRunner.query(`
      CREATE TABLE "sessions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "last_activity_at" TIMESTAMPTZ NOT NULL,
        "csrf_secret" text NOT NULL,
        "metadata" jsonb,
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
        "user_id" uuid NOT NULL,
        "appearance" character varying(16) NOT NULL DEFAULT 'system',
        "time_zone" character varying(64) NOT NULL,
        "date_format" character varying(32) NOT NULL DEFAULT 'DD/MM/YYYY',
        "time_format" character varying(16) NOT NULL DEFAULT '12-hour',
        "mute_reminder_due" boolean NOT NULL DEFAULT false,
        "version" integer NOT NULL DEFAULT 1,
        CONSTRAINT "PK_user_preferences" PRIMARY KEY ("user_id"),
        CONSTRAINT "FK_user_preferences_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "owner_id" uuid NOT NULL,
        "name" character varying(50) NOT NULL,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_categories" PRIMARY KEY ("id"),
        CONSTRAINT "FK_categories_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_categories_owner_name_lower" ON "categories" ("owner_id", LOWER("name"))`,
    );

    await queryRunner.query(`
      CREATE TABLE "tasks" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "owner_id" uuid NOT NULL,
        "title" character varying(200) NOT NULL,
        "description" text,
        "status" character varying(16) NOT NULL DEFAULT 'pending',
        "priority" character varying(16) NOT NULL DEFAULT 'medium',
        "category_id" uuid,
        "due_date" date,
        "due_time" time,
        "archived" boolean NOT NULL DEFAULT false,
        "recurrence_frequency" character varying(16),
        "recurrence_interval" integer,
        "recurrence_weekdays" smallint[],
        "recurrence_end_date" date,
        "series_id" uuid,
        "occurrence_key" text,
        "version" integer NOT NULL DEFAULT 1,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_tasks" PRIMARY KEY ("id"),
        CONSTRAINT "FK_tasks_owner" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_tasks_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_tasks_series_occurrence" ON "tasks" ("series_id", "occurrence_key") WHERE "series_id" IS NOT NULL AND "occurrence_key" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_list_by_due" ON "tasks" ("owner_id", "archived", "due_date" ASC NULLS LAST)`,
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
      `CREATE INDEX "IDX_tasks_overdue_worker" ON "tasks" ("due_date") WHERE "status" = 'pending' AND "archived" = false`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_title_trgm" ON "tasks" USING gin ("title" gin_trgm_ops)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_tasks_description_trgm" ON "tasks" USING gin ("description" gin_trgm_ops)`,
    );

    await queryRunner.query(`
      CREATE TABLE "subtasks" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "task_id" uuid NOT NULL,
        "title" character varying(200) NOT NULL,
        "description" text,
        "completed" boolean NOT NULL DEFAULT false,
        "due_at" TIMESTAMPTZ,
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
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "task_id" uuid NOT NULL,
        "text" character varying(500) NOT NULL,
        "completed" boolean NOT NULL DEFAULT false,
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
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "task_id" uuid NOT NULL,
        "remind_at" TIMESTAMPTZ NOT NULL,
        "offset_from_due_minutes" integer NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'pending',
        CONSTRAINT "PK_reminders" PRIMARY KEY ("id"),
        CONSTRAINT "FK_reminders_task" FOREIGN KEY ("task_id") REFERENCES "tasks"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_reminders_pending_remind_at" ON "reminders" ("remind_at") WHERE "status" = 'pending'`,
    );

    await queryRunner.query(`
      CREATE TABLE "notifications" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "type" character varying(32) NOT NULL,
        "task_id" uuid,
        "dedupe_key" character varying(256) NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "read_at" TIMESTAMPTZ,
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
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "purpose" character varying(32) NOT NULL,
        "token_hash" character varying(64) NOT NULL,
        "expires_at" TIMESTAMPTZ NOT NULL,
        "target_email" character varying(320),
        "consumed_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_auth_tokens" PRIMARY KEY ("id"),
        CONSTRAINT "FK_auth_tokens_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_auth_tokens_token_hash" ON "auth_tokens" ("token_hash")`,
    );

    await queryRunner.query(`
      CREATE TABLE "job_runs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "job_type" character varying(64) NOT NULL,
        "partition_key" character varying(256) NOT NULL,
        "run_key" character varying(256) NOT NULL,
        "status" character varying(16) NOT NULL DEFAULT 'pending',
        "completed_at" TIMESTAMPTZ,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_job_runs" PRIMARY KEY ("id"),
        CONSTRAINT "uq_job_runs_ledger" UNIQUE ("job_type", "partition_key", "run_key")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "sse_outbox" (
        "id" bigserial NOT NULL,
        "user_id" uuid NOT NULL,
        "event_type" character varying(64) NOT NULL,
        "payload" jsonb NOT NULL,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "published_at" TIMESTAMPTZ,
        CONSTRAINT "PK_sse_outbox" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sse_outbox_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_sse_outbox_publish" ON "sse_outbox" ("published_at" NULLS FIRST, "id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sse_outbox_user_id" ON "sse_outbox" ("user_id", "id")`,
    );

    await queryRunner.query(`
      CREATE TABLE "series_skipped_occurrences" (
        "series_id" uuid NOT NULL,
        "occurrence_key" text NOT NULL,
        "skipped_at" TIMESTAMPTZ NOT NULL,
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
