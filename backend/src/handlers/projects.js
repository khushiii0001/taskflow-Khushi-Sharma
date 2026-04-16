import {
  respondError,
  respondValidationFailed,
  writeJSON,
} from '../responses.js';
import { taskRowsToJson } from './tasks.js';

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

function projectRowToJson(p) {
  const o = {
    id: p.id,
    name: p.name,
    owner_id: p.owner_id,
    created_at: iso(p.created_at),
  };
  if (p.description != null && p.description !== '') {
    o.description = p.description;
  }
  return o;
}

function iso(d) {
  if (!d) return null;
  if (d instanceof Date) return d.toISOString();
  return String(d);
}

export function createProjectHandlers(pool) {
  return {
    async list(req, res) {
      const userId = req.userId;
      const { rows } = await pool.query(
        `SELECT DISTINCT p.id, p.name, p.description, p.owner_id, p.created_at
         FROM projects p
         LEFT JOIN tasks t ON t.project_id = p.id
         WHERE p.owner_id = $1 OR t.assignee_id = $1
         ORDER BY p.created_at DESC`,
        [userId]
      );
      const out = rows.map((r) => projectRowToJson(r));
      writeJSON(res, 200, out);
    },

    async create(req, res) {
      const userId = req.userId;
      const body = req.body;
      if (!body || typeof body !== 'object') {
        return respondError(res, 400, 'invalid json');
      }
      const name = String(body.name ?? '').trim();
      const fields = {};
      if (!name) fields.name = 'is required';
      if (Object.keys(fields).length > 0) {
        return respondValidationFailed(res, fields);
      }

      const description = body.description ?? null;

      try {
        const { rows } = await pool.query(
          `INSERT INTO projects (name, description, owner_id) VALUES ($1, $2, $3)
           RETURNING id, name, description, owner_id, created_at`,
          [name, description, userId]
        );
        writeJSON(res, 201, projectRowToJson(rows[0]));
      } catch {
        respondError(res, 500, 'could not create project');
      }
    },

    async get(req, res) {
      const userId = req.userId;
      const projectID = req.params.projectID;
      if (!isUuid(projectID)) {
        return respondError(res, 400, 'invalid project id');
      }

      const okAccess = await userHasProjectAccess(pool, userId, projectID);
      if (!okAccess) {
        return respondError(res, 404, 'not found');
      }

      let p;
      try {
        const { rows } = await pool.query(
          `SELECT id, name, description, owner_id, created_at FROM projects WHERE id = $1`,
          [projectID]
        );
        p = rows[0];
      } catch {
        return respondError(res, 500, 'could not load project');
      }
      if (!p) {
        return respondError(res, 404, 'not found');
      }

      const taskResult = await pool.query(
        `SELECT id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at
         FROM tasks WHERE project_id = $1 ORDER BY created_at ASC`,
        [projectID]
      );

      const tasks = taskRowsToJson(taskResult.rows);

      writeJSON(res, 200, {
        ...projectRowToJson(p),
        tasks,
      });
    },

    async update(req, res) {
      const userId = req.userId;
      const projectID = req.params.projectID;
      if (!isUuid(projectID)) {
        return respondError(res, 400, 'invalid project id');
      }

      const body = req.body;
      if (!body || typeof body !== 'object') {
        return respondError(res, 400, 'invalid json');
      }

      if (body.name != null && String(body.name).trim() === '') {
        return respondValidationFailed(res, { name: 'cannot be empty' });
      }

      let ownerRow;
      try {
        const { rows } = await pool.query(
          `SELECT owner_id FROM projects WHERE id = $1`,
          [projectID]
        );
        ownerRow = rows[0];
      } catch {
        return respondError(res, 500, 'could not load project');
      }
      if (!ownerRow) {
        return respondError(res, 404, 'not found');
      }
      if (String(ownerRow.owner_id) !== String(userId)) {
        return respondError(res, 403, 'forbidden');
      }

      let nameRow;
      try {
        const { rows } = await pool.query(
          `SELECT name, description FROM projects WHERE id = $1`,
          [projectID]
        );
        nameRow = rows[0];
      } catch {
        return respondError(res, 500, 'could not load project');
      }

      let nextName = nameRow.name;
      if (body.name != null) {
        nextName = String(body.name).trim();
      }
      let nextDesc = nameRow.description;
      if (body.description !== undefined) {
        nextDesc = body.description;
      }

      try {
        const { rows } = await pool.query(
          `UPDATE projects SET name = $1, description = $2 WHERE id = $3
           RETURNING id, name, description, owner_id, created_at`,
          [nextName, nextDesc, projectID]
        );
        writeJSON(res, 200, projectRowToJson(rows[0]));
      } catch {
        respondError(res, 500, 'could not update project');
      }
    },

    async remove(req, res) {
      const userId = req.userId;
      const projectID = req.params.projectID;
      if (!isUuid(projectID)) {
        return respondError(res, 400, 'invalid project id');
      }

      let ownerRow;
      try {
        const { rows } = await pool.query(
          `SELECT owner_id FROM projects WHERE id = $1`,
          [projectID]
        );
        ownerRow = rows[0];
      } catch {
        return respondError(res, 500, 'could not load project');
      }
      if (!ownerRow) {
        return respondError(res, 404, 'not found');
      }
      if (String(ownerRow.owner_id) !== String(userId)) {
        return respondError(res, 403, 'forbidden');
      }

      try {
        await pool.query(`DELETE FROM projects WHERE id = $1`, [projectID]);
        res.status(204).end();
      } catch {
        respondError(res, 500, 'could not delete project');
      }
    },
  };
}

function isUuid(s) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(s)
  );
}
