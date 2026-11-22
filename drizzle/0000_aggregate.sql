CREATE TABLE factory (id INTEGER PRIMARY KEY CHECK (id=1), version INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL CHECK(json_valid(data)));
--> statement-breakpoint
CREATE TABLE sessions (token TEXT PRIMARY KEY, username TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE VIEW stock_ledger AS SELECT json_extract(j.value,'id') AS id, json_extract(j.value,'item') AS item, json_extract(j.value,'qty') AS quantity_milliunits, json_extract(j.value,'source') AS source, json_extract(j.value,'date') AS date FROM factory,json_each(factory.data,'$.ledger') j;
--> statement-breakpoint
CREATE VIEW audit_trail AS SELECT j.value AS event FROM factory,json_each(factory.data,'$.audit') j;
