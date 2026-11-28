CREATE VIRTUAL TABLE articles_fts USING fts5(title, description, content='articles', content_rowid='rowid', tokenize='unicode61 remove_diacritics 2');
--> statement-breakpoint
CREATE TRIGGER articles_fts_insert AFTER INSERT ON articles BEGIN
  INSERT INTO articles_fts(rowid,title,description) VALUES (new.rowid,new.title,new.description);
END;
--> statement-breakpoint
CREATE TRIGGER articles_fts_update AFTER UPDATE OF title,description ON articles
WHEN old.title IS NOT new.title OR old.description IS NOT new.description BEGIN
  INSERT INTO articles_fts(articles_fts,rowid,title,description) VALUES ('delete',old.rowid,old.title,old.description);
  INSERT INTO articles_fts(rowid,title,description) VALUES (new.rowid,new.title,new.description);
END;
--> statement-breakpoint
CREATE TRIGGER articles_fts_delete AFTER DELETE ON articles BEGIN
  INSERT INTO articles_fts(articles_fts,rowid,title,description) VALUES ('delete',old.rowid,old.title,old.description);
END;
--> statement-breakpoint
INSERT INTO articles_fts(articles_fts) VALUES ('rebuild');
