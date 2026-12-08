import type { RotempoDB } from './db'
import type { AuditEntry } from '../domain/types'
import { newId, now } from './ids'

/** Records who-changed-what history (local only). Call inside the same transaction. */
export async function audit(db: RotempoDB, entity: string, entityId: string, action: AuditEntry['action'], before?: unknown, after?: unknown) {
  await db.auditLog.add({ id: newId(), entity, entityId, action, before, after, at: now() })
}
