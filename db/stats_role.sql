-- Read-only role for statistics (KDBS2). It sees only the statistics view.
-- Run once as the database owner, with a password of your own:
--   psql "$DATABASE_URL" -v stats_password="..." -f db/stats_role.sql
CREATE ROLE stats_user LOGIN PASSWORD :'stats_password';
SELECT format('GRANT CONNECT ON DATABASE %I TO stats_user', current_database()) \gexec
GRANT USAGE ON SCHEMA public TO stats_user;
GRANT SELECT ON user_statistics_view TO stats_user;
