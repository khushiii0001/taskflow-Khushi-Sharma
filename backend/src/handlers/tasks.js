import {
  respondError,
  respondValidationFailed,
  writeJSON,
} from '../responses.js';

const TASK_STATUSES = new Set(['todo', 'in_progress', 'done']);
const TASK_PRIORITIES = new Set(['low', 'medium', 'high']);

function validTaskStatus(s) {
  return TASK_STATUSES.has(s);
}

function validTaskPriority(s) {
  return TASK_PRIORITIES.has(s);
}

function iso(d) {
  if (!d) return null;
  if (d instanceof Date) return d.toISOString();
  return String(d);
}

export function taskRowToJson(row) {
  const t = {
    id: row.id,
    title: row.title,
    status: row.status,
    priority: row.priority,
    project_id: row.project_id,
    created_at: iso(row.created_at),
    updated_at: iso(row.updated_at),
  };
  if (row.description != null && row.description !== '') {
    t.description = row.description;
  }
  if (row.assignee_id != null) {
    t.assignee_id = row.assignee_id;
  }
  if (row.due_date != null) {
    const d = row.due_date;
    t.due_date = d instanceof Date ? d.toISOString() : iso(d);
  }
  return t;
}

export function taskRowsToJson(rows) {
  return rows.map((r) => taskRowToJson(r));
}

async function userHasProjectAccess(pool, userId, projectId) {
  const { rows } = await pool.query(
    `SELECT 1 FROM projects p
     WHERE p.id = $1 AND (
       p.owner_id = $2 OR EXISTS (
         SELECT 1 FROM tasks t WHERE t.project_id = p.id AND t.assignee_id = $2
       )
     )`,
    [projectId, userId]
  );
  return rows.length > 0;
}

function isUuid(s) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(s)
  );
}

export function createTaskHandlers(pool) {
  return {
    async listByProject(req, res) {
      const userId = req.userId;
      const projectID = req.params.projectID;
      if (!isUuid(projectID)) {
        return respondError(res, 400, 'invalid project id');
      }

      const okAccess = await userHasProjectAccess(pool, userId, projectID);
      if (!okAccess) {
        return respondError(res, 404, 'not found');
      }

      const status = req.query.status;
      const assignee = req.query.assignee;

      const args = [projectID];
      let q = `SELECT id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at
               FROM tasks WHERE project_id = $1`;
      let n = 2;
      if (status) {
        q += ` AND status = $${n}`;
        args.push(status);
        n++;
      }
      if (assignee) {
        if (!isUuid(assignee)) {
          return respondError(res, 400, 'invalid assignee id');
        }
        q += ` AND assignee_id = $${n}`;
        args.push(assignee);
        n++;
      }
      q += ' ORDER BY created_at ASC';

      try {
        const { rows } = await pool.query(q, args);
        writeJSON(res, 200, taskRowsToJson(rows));
      } catch {
        respondError(res, 500, 'could not list tasks');
      }
    },

    async create(req, res) {
      const userId = req.userId;
      const projectID = req.params.projectID;
      if (!isUuid(projectID)) {
        return respondError(res, 400, 'invalid project id');
      }

      const body = req.body;
      if (!body || typeof body !== 'object') {
        return respondError(res, 400, 'invalid json');
      }

      const title = String(body.title ?? '').trim();
      const fields = {};
      if (!title) fields.title = 'is required';
      if (body.status != null && body.status !== '' && !validTaskStatus(body.status)) {
        fields.status = 'must be todo, in_progress, or done';
      }
      if (body.priority != null && body.priority !== '' && !validTaskPriority(body.priority)) {
        fields.priority = 'must be low, medium, or high';
      }
      if (Object.keys(fields).length > 0) {
        return respondValidationFailed(res, fields);
      }

      const okAccess = await userHasProjectAccess(pool, userId, projectID);
      if (!okAccess) {
        return respondError(res, 404, 'not found');
      }

      const st = body.status && body.status !== '' ? body.status : 'todo';
      const pr = body.priority && body.priority !== '' ? body.priority : 'medium';

      let dueVal = null;
      if (body.due_date != null && body.due_date !== '') {
        const ds = String(body.due_date);
        const t = Date.parse(ds);
        if (Number.isNaN(t)) {
          return respondValidationFailed(res, { due_date: 'invalid date' });
        }
        const m = ds.match(/^(\d{4}-\d{2}-\d{2})/);
        if (m) {
          dueVal = m[1];
        } else {
          const d = new Date(ds);
          const y = d.getUTCFullYear();
          const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
          const day = String(d.getUTCDate()).padStart(2, '0');
          dueVal = `${y}-${mo}-${day}`;
        }
      }

      let assigneeId = body.assignee_id ?? null;
      if (assigneeId === '') assigneeId = null;

      try {
        const { rows } = await pool.query(
          `INSERT INTO tasks (title, description, status, priority, project_id, assignee_id, due_date)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at`,
          [
            title,
            body.description ?? null,
            st,
            pr,
            projectID,
            assigneeId,
            dueVal,
          ]
        );
        writeJSON(res, 201, taskRowToJson(rows[0]));
      } catch {
        respondError(res, 500, 'could not create task');
      }
    },

    async update(req, res) {
      const userId = req.userId;
      const taskID = req.params.taskID;
      if (!isUuid(taskID)) {
        return respondError(res, 400, 'invalid task id');
      }

      let patch;
      try {
        patch = req.body;
        if (typeof patch !== 'object' || patch === null) {
          return respondError(res, 400, 'invalid json');
        }
      } catch {
        return respondError(res, 400, 'invalid json');
      }

      let projectRow;
      try {
        const { rows } = await pool.query(
          `SELECT project_id FROM tasks WHERE id = $1`,
          [taskID]
        );
        projectRow = rows[0];
      } catch {
        return respondError(res, 500, 'could not load task');
      }
      if (!projectRow) {
        return respondError(res, 404, 'not found');
      }

      const projectID = projectRow.project_id;

      const okAccess = await userHasProjectAccess(pool, userId, projectID);
      if (!okAccess) {
        return respondError(res, 404, 'not found');
      }

      const sets = [];
      const args = [];
      let i = 1;

      if (Object.prototype.hasOwnProperty.call(patch, 'title')) {
        if (typeof patch.title !== 'string') {
          return respondError(res, 400, 'invalid title');
        }
        if (patch.title.trim() === '') {
          return respondValidationFailed(res, { title: 'cannot be empty' });
        }
        sets.push(`title = $${i}`);
        args.push(patch.title.trim());
        i++;
      }

      if (Object.prototype.hasOwnProperty.call(patch, 'description')) {
        if (patch.description === null) {
          sets.push(`description = $${i}`);
          args.push(null);
          i++;
        } else {
          if (typeof patch.description !== 'string') {
            return respondError(res, 400, 'invalid description');
          }
          sets.push(`description = $${i}`);
          args.push(patch.description);
          i++;
        }
      }

      if (Object.prototype.hasOwnProperty.call(patch, 'status')) {
        const s = patch.status;
        if (s != null && typeof s !== 'string') {
          return respondError(res, 400, 'invalid status');
        }
        if (s != null && s !== '' && !validTaskStatus(s)) {
          return respondValidationFailed(res, {
            status: 'must be todo, in_progress, or done',
          });
        }
        if (s != null && s !== '') {
          sets.push(`status = $${i}`);
          args.push(s);
          i++;
        }
      }

      if (Object.prototype.hasOwnProperty.call(patch, 'priority')) {
        const s = patch.priority;
        if (s != null && typeof s !== 'string') {
          return respondError(res, 400, 'invalid priority');
        }
        if (s != null && s !== '' && !validTaskPriority(s)) {
          return respondValidationFailed(res, {
            priority: 'must be low, medium, or high',
          });
        }
        if (s != null && s !== '') {
          sets.push(`priority = $${i}`);
          args.push(s);
          i++;
        }
      }

      if (Object.prototype.hasOwnProperty.call(patch, 'assignee_id')) {
        if (patch.assignee_id === null) {
          sets.push(`assignee_id = $${i}`);
          args.push(null);
          i++;
        } else {
          if (!isUuid(String(patch.assignee_id))) {
            return respondError(res, 400, 'invalid assignee id');
          }
          sets.push(`assignee_id = $${i}::uuid`);
          args.push(patch.assignee_id);
          i++;
        }
      }

      if (Object.prototype.hasOwnProperty.call(patch, 'due_date')) {
        if (patch.due_date === null) {
          sets.push(`due_date = $${i}`);
          args.push(null);
          i++;
        } else if (patch.due_date === '') {
          sets.push(`due_date = $${i}`);
          args.push(null);
          i++;
        } else {
          if (typeof patch.due_date !== 'string') {
            return respondError(res, 400, 'invalid due_date');
          }
          const s = patch.due_date;
          const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
          let dateStr = m ? m[1] : null;
          if (!dateStr) {
            const d = new Date(s);
            if (Number.isNaN(d.getTime())) {
              return respondError(res, 400, 'invalid due_date');
            }
            const y = d.getUTCFullYear();
            const mo = String(d.getUTCMonth() + 1).padStart(2, '0');
            const day = String(d.getUTCDate()).padStart(2, '0');
            dateStr = `${y}-${mo}-${day}`;
          }
          const t = Date.parse(dateStr + 'T00:00:00Z');
          if (Number.isNaN(t)) {
            return respondValidationFailed(res, { due_date: 'invalid date' });
          }
          sets.push(`due_date = $${i}::date`);
          args.push(dateStr);
          i++;
        }
      }

      if (sets.length === 0) {
        try {
          const { rows } = await pool.query(
            `SELECT id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at
             FROM tasks WHERE id = $1`,
            [taskID]
          );
          const row = rows[0];
          if (!row) {
            return respondError(res, 404, 'not found');
          }
          writeJSON(res, 200, taskRowToJson(row));
        } catch {
          return respondError(res, 500, 'could not load task');
        }
        return;
      }

      sets.push('updated_at = NOW()');
      args.push(taskID);
      const q = `UPDATE tasks SET ${sets.join(', ')} WHERE id = $${i}
         RETURNING id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at`;

      try {
        const { rows } = await pool.query(q, args);
        const row = rows[0];
        if (!row) {
          return respondError(res, 404, 'not found');
        }
        writeJSON(res, 200, taskRowToJson(row));
      } catch {
        respondError(res, 500, 'could not update task');
      }
    },

    async remove(req, res) {
      const userId = req.userId;
      const taskID = req.params.taskID;
      if (!isUuid(taskID)) {
        return respondError(res, 400, 'invalid task id');
      }

      let row;
      try {
        const { rows } = await pool.query(
          `SELECT t.assignee_id, p.owner_id
           FROM tasks t
           INNER JOIN projects p ON p.id = t.project_id
           WHERE t.id = $1`,
          [taskID]
        );
        row = rows[0];
      } catch {
        return respondError(res, 500, 'could not load task');
      }
      if (!row) {
        return respondError(res, 404, 'not found');
      }

      let allowed = String(row.owner_id) === String(userId);
      if (row.assignee_id != null && String(row.assignee_id) === String(userId)) {
        allowed = true;
      }
      if (!allowed) {
        return respondError(res, 403, 'forbidden');
      }

      try {
        await pool.query(`DELETE FROM tasks WHERE id = $1`, [taskID]);
        res.status(204).end();
      } catch {
        respondError(res, 500, 'could not delete task');
      }
    },
  };
}
