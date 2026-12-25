import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";

const MIGRATIONS = [
  {
    version: 1,
    sql: `
      PRAGMA foreign_keys = ON;

      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE CHECK (email = lower(trim(email))),
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE INDEX sessions_user_id_idx ON sessions(user_id);
      CREATE INDEX sessions_expires_at_idx ON sessions(expires_at);
    `,
  },
  {
    version: 2,
    sql: `
      CREATE TABLE password_reset_tokens (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );

      CREATE INDEX password_reset_tokens_user_id_idx
        ON password_reset_tokens(user_id);
      CREATE INDEX password_reset_tokens_expires_at_idx
        ON password_reset_tokens(expires_at);
    `,
  },
  {
    version: 3,
    sql: `
      CREATE TABLE issue_pins (
        id TEXT PRIMARY KEY,
        creator_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        title TEXT NOT NULL,
        reporter_contact TEXT,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE contributions (
        id TEXT PRIMARY KEY,
        user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        issue_pin_id TEXT NOT NULL REFERENCES issue_pins(id) ON DELETE CASCADE,
        public_note TEXT NOT NULL,
        private_note TEXT,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE badges (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        badge_key TEXT NOT NULL,
        awarded_at INTEGER NOT NULL
      );

      CREATE TABLE audit_records (
        id TEXT PRIMARY KEY,
        actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        event_type TEXT NOT NULL,
        occurred_at INTEGER NOT NULL,
        retain_until INTEGER NOT NULL
      );

      CREATE INDEX issue_pins_creator_user_id_idx ON issue_pins(creator_user_id);
      CREATE INDEX contributions_user_id_idx ON contributions(user_id);
      CREATE INDEX badges_user_id_idx ON badges(user_id);
      CREATE INDEX audit_records_actor_user_id_idx ON audit_records(actor_user_id);
      CREATE INDEX audit_records_retain_until_idx ON audit_records(retain_until);
    `,
  },
] as const;

export interface PublicUser {
  id: string;
  email: string;
  createdAt: number;
  updatedAt: number;
}

export interface AuthenticationUser extends PublicUser {
  passwordHash: string;
}

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  created_at: number;
  updated_at: number;
}

interface PasswordResetTokenRow {
  token_hash: string;
  user_id: string;
  created_at: number;
  expires_at: number;
}

export interface PasswordResetTokenRecord {
  tokenHash: string;
  userId: string;
  createdAtSeconds: number;
  expiresAtSeconds: number;
}

function toAuthenticationUser(row: UserRow): AuthenticationUser {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function ensureDatabaseDirectory(filename: string): void {
  if (filename === ":memory:" || filename.startsWith("file:")) return;
  mkdirSync(dirname(filename), { recursive: true });
}

export class AuthDatabase {
  private readonly database: Database.Database;

  constructor(filename: string) {
    ensureDatabaseDirectory(filename);
    this.database = new Database(filename);
    this.database.pragma("foreign_keys = ON");
    this.runMigrations();
  }

  private runMigrations(): void {
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at INTEGER NOT NULL
      )
    `);

    const applied = this.database.prepare(
      "SELECT 1 FROM schema_migrations WHERE version = ?",
    );
    const record = this.database.prepare(
      "INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)",
    );

    for (const migration of MIGRATIONS) {
      if (applied.get(migration.version)) continue;
      this.database.transaction(() => {
        this.database.exec(migration.sql);
        record.run(migration.version, Math.floor(Date.now() / 1000));
      })();
    }
  }

  appliedMigrationVersions(): number[] {
    return (
      this.database
        .prepare("SELECT version FROM schema_migrations ORDER BY version")
        .all() as Array<{ version: number }>
    ).map(({ version }) => version);
  }

  insertUser(input: {
    id: string;
    email: string;
    passwordHash: string;
    nowSeconds: number;
  }): PublicUser {
    this.database
      .prepare(
        `INSERT INTO users (id, email, password_hash, created_at, updated_at)
         VALUES (@id, @email, @passwordHash, @nowSeconds, @nowSeconds)`,
      )
      .run(input);

    const user = this.findUserForAuthentication(input.email);
    if (!user) throw new Error("User insert did not return a row.");
    return this.toPublicUser(user);
  }

  findUserForAuthentication(email: string): AuthenticationUser | null {
    const row = this.database
      .prepare(
        `SELECT id, email, password_hash, created_at, updated_at
         FROM users WHERE email = ?`,
      )
      .get(email) as UserRow | undefined;
    return row ? toAuthenticationUser(row) : null;
  }

  replacePasswordResetToken(input: {
    tokenHash: string;
    userId: string;
    nowSeconds: number;
    expiresAtSeconds: number;
  }): void {
    this.database.transaction(() => {
      this.database
        .prepare("DELETE FROM password_reset_tokens WHERE user_id = ?")
        .run(input.userId);
      this.database
        .prepare(
          `INSERT INTO password_reset_tokens
             (token_hash, user_id, created_at, expires_at)
           VALUES (@tokenHash, @userId, @nowSeconds, @expiresAtSeconds)`,
        )
        .run(input);
    })();
  }

  findPasswordResetToken(tokenHash: string): PasswordResetTokenRecord | null {
    const row = this.database
      .prepare(
        `SELECT token_hash, user_id, created_at, expires_at
         FROM password_reset_tokens WHERE token_hash = ?`,
      )
      .get(tokenHash) as PasswordResetTokenRow | undefined;
    return row
      ? {
          tokenHash: row.token_hash,
          userId: row.user_id,
          createdAtSeconds: row.created_at,
          expiresAtSeconds: row.expires_at,
        }
      : null;
  }

  deletePasswordResetToken(tokenHash: string): void {
    this.database
      .prepare("DELETE FROM password_reset_tokens WHERE token_hash = ?")
      .run(tokenHash);
  }

  consumePasswordResetToken(input: {
    tokenHash: string;
    passwordHash: string;
    nowSeconds: number;
  }): boolean {
    return this.database.transaction(() => {
      const token = this.database
        .prepare(
          `SELECT user_id
           FROM password_reset_tokens
           WHERE token_hash = ? AND expires_at > ?`,
        )
        .get(input.tokenHash, input.nowSeconds) as
        { user_id: string } | undefined;
      if (!token) return false;

      this.database
        .prepare(
          `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`,
        )
        .run(input.passwordHash, input.nowSeconds, token.user_id);
      this.database
        .prepare("DELETE FROM sessions WHERE user_id = ?")
        .run(token.user_id);
      this.database
        .prepare("DELETE FROM password_reset_tokens WHERE user_id = ?")
        .run(token.user_id);
      return true;
    })();
  }

  createSession(input: {
    tokenHash: string;
    userId: string;
    nowSeconds: number;
    expiresAtSeconds: number;
  }): void {
    this.database
      .prepare(
        `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
         VALUES (@tokenHash, @userId, @nowSeconds, @expiresAtSeconds)`,
      )
      .run(input);
  }

  findUserBySession(tokenHash: string, nowSeconds: number): PublicUser | null {
    const row = this.database
      .prepare(
        `SELECT users.id, users.email, users.password_hash, users.created_at, users.updated_at
         FROM sessions
         JOIN users ON users.id = sessions.user_id
         WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
      )
      .get(tokenHash, nowSeconds) as UserRow | undefined;
    return row ? this.toPublicUser(toAuthenticationUser(row)) : null;
  }

  deleteSession(tokenHash: string): boolean {
    return (
      this.database
        .prepare("DELETE FROM sessions WHERE token_hash = ?")
        .run(tokenHash).changes > 0
    );
  }

  deleteExpiredSessions(nowSeconds: number): void {
    this.database
      .prepare("DELETE FROM sessions WHERE expires_at <= ?")
      .run(nowSeconds);
  }

  createIssuePin(input: {
    id: string;
    creatorUserId: string;
    title: string;
    reporterContact: string | null;
    nowSeconds: number;
  }): void {
    this.database
      .prepare(
        `INSERT INTO issue_pins
           (id, creator_user_id, title, reporter_contact, created_at)
         VALUES (@id, @creatorUserId, @title, @reporterContact, @nowSeconds)`,
      )
      .run(input);
  }

  createContribution(input: {
    id: string;
    userId: string;
    issuePinId: string;
    publicNote: string;
    privateNote: string | null;
    nowSeconds: number;
  }): void {
    this.database
      .prepare(
        `INSERT INTO contributions
           (id, user_id, issue_pin_id, public_note, private_note, created_at)
         VALUES (@id, @userId, @issuePinId, @publicNote, @privateNote,
                 @nowSeconds)`,
      )
      .run(input);
  }

  grantBadge(input: {
    id: string;
    userId: string;
    badgeKey: string;
    nowSeconds: number;
  }): void {
    this.database
      .prepare(
        `INSERT INTO badges (id, user_id, badge_key, awarded_at)
         VALUES (@id, @userId, @badgeKey, @nowSeconds)`,
      )
      .run(input);
  }

  recordAuditEvent(input: {
    id: string;
    actorUserId: string | null;
    eventType: string;
    nowSeconds: number;
    retainUntilSeconds: number;
  }): void {
    this.database
      .prepare(
        `INSERT INTO audit_records
           (id, actor_user_id, event_type, occurred_at, retain_until)
         VALUES (@id, @actorUserId, @eventType, @nowSeconds,
                 @retainUntilSeconds)`,
      )
      .run(input);
  }

  deleteAccountData(
    userId: string,
    nowSeconds: number,
    deletionAuditId: string,
  ): boolean {
    return this.database.transaction(() => {
      const exists = this.database
        .prepare("SELECT 1 FROM users WHERE id = ?")
        .get(userId);
      if (!exists) return false;

      this.database
        .prepare(
          `UPDATE issue_pins
           SET reporter_contact = NULL
           WHERE creator_user_id = ?`,
        )
        .run(userId);
      this.database
        .prepare(
          `UPDATE contributions
           SET private_note = NULL
           WHERE user_id = ?`,
        )
        .run(userId);
      this.database.prepare("DELETE FROM users WHERE id = ?").run(userId);
      this.database
        .prepare(
          `INSERT INTO audit_records
             (id, actor_user_id, event_type, occurred_at, retain_until)
           VALUES (?, NULL, 'account.deleted', ?, ?)`,
        )
        .run(deletionAuditId, nowSeconds, nowSeconds + 60 * 60 * 24 * 365);
      return true;
    })();
  }

  deleteExpiredAuditRecords(nowSeconds: number): void {
    this.database
      .prepare("DELETE FROM audit_records WHERE retain_until <= ?")
      .run(nowSeconds);
  }

  accountLifecycleSnapshot(): {
    issuePins: Array<{
      creatorUserId: string | null;
      reporterContact: string | null;
      title: string;
    }>;
    contributions: Array<{
      userId: string | null;
      privateNote: string | null;
      publicNote: string;
    }>;
    badgeCount: number;
    auditRecords: Array<{
      actorUserId: string | null;
      eventType: string;
    }>;
    passwordResetTokenCount: number;
    sessionCount: number;
  } {
    const issuePins = this.database
      .prepare(
        `SELECT creator_user_id AS creatorUserId,
                reporter_contact AS reporterContact, title
         FROM issue_pins ORDER BY id`,
      )
      .all() as Array<{
      creatorUserId: string | null;
      reporterContact: string | null;
      title: string;
    }>;
    const contributions = this.database
      .prepare(
        `SELECT user_id AS userId, private_note AS privateNote,
                public_note AS publicNote
         FROM contributions ORDER BY id`,
      )
      .all() as Array<{
      userId: string | null;
      privateNote: string | null;
      publicNote: string;
    }>;
    const auditRecords = this.database
      .prepare(
        `SELECT actor_user_id AS actorUserId, event_type AS eventType
         FROM audit_records ORDER BY occurred_at, rowid`,
      )
      .all() as Array<{
      actorUserId: string | null;
      eventType: string;
    }>;
    const count = (table: string): number =>
      (
        this.database
          .prepare(`SELECT count(*) AS count FROM ${table}`)
          .get() as {
          count: number;
        }
      ).count;

    return {
      issuePins,
      contributions,
      badgeCount: count("badges"),
      auditRecords,
      passwordResetTokenCount: count("password_reset_tokens"),
      sessionCount: count("sessions"),
    };
  }

  close(): void {
    this.database.close();
  }

  private toPublicUser(user: AuthenticationUser): PublicUser {
    return {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
