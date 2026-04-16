-- Idempotent demo data (aligned with backend/seed.sql).
-- Links project owner and assignee to whichever row has test@example.com (avoids FK failures
-- if that email was registered with a different user id before this migration runs).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO users (id, name, email, password_hash, created_at)
SELECT
    '11111111-1111-1111-1111-111111111111'::uuid,
    'Test User',
    'test@example.com',
    crypt('password123', gen_salt('bf', 12)),
    now()
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'test@example.com');

INSERT INTO projects (id, name, description, owner_id, created_at)
SELECT
    '22222222-2222-2222-2222-222222222222'::uuid,
    'Demo Project',
    'Seeded project for TaskFlow',
    u.id,
    now()
FROM (SELECT id FROM users WHERE email = 'test@example.com' LIMIT 1) AS u
ON CONFLICT (id) DO NOTHING;

INSERT INTO tasks (id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at)
SELECT
    '33333333-3333-3333-3333-333333333331'::uuid,
    'Draft task',
    NULL,
    'todo',
    'low',
    '22222222-2222-2222-2222-222222222222'::uuid,
    NULL,
    NULL,
    now(),
    now()
WHERE EXISTS (SELECT 1 FROM projects WHERE id = '22222222-2222-2222-2222-222222222222'::uuid)
ON CONFLICT (id) DO NOTHING;

INSERT INTO tasks (id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at)
SELECT
    '33333333-3333-3333-3333-333333333332'::uuid,
    'In progress task',
    NULL,
    'in_progress',
    'medium',
    '22222222-2222-2222-2222-222222222222'::uuid,
    u.id,
    NULL,
    now(),
    now()
FROM (SELECT id FROM users WHERE email = 'test@example.com' LIMIT 1) AS u
WHERE EXISTS (SELECT 1 FROM projects WHERE id = '22222222-2222-2222-2222-222222222222'::uuid)
ON CONFLICT (id) DO NOTHING;

INSERT INTO tasks (id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at)
SELECT
    '33333333-3333-3333-3333-333333333333'::uuid,
    'Done task',
    NULL,
    'done',
    'high',
    '22222222-2222-2222-2222-222222222222'::uuid,
    NULL,
    NULL,
    now(),
    now()
WHERE EXISTS (SELECT 1 FROM projects WHERE id = '22222222-2222-2222-2222-222222222222'::uuid)
ON CONFLICT (id) DO NOTHING;
