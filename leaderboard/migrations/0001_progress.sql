-- Rank runs that haven't reached Mars too: a database made from the first schema.sql needs these.
ALTER TABLE scores ADD COLUMN won  INTEGER NOT NULL DEFAULT 1;
ALTER TABLE scores ADD COLUMN prog INTEGER NOT NULL DEFAULT 6;
DROP INDEX IF EXISTS scores_by_time;
CREATE INDEX IF NOT EXISTS scores_by_rank ON scores (board, won DESC, prog DESC, time);
