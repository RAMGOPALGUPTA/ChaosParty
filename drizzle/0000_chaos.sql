CREATE TABLE party_rooms (
 code TEXT PRIMARY KEY, queue INTEGER NOT NULL,
 revision INTEGER NOT NULL, touched INTEGER NOT NULL, body TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX party_queue ON party_rooms(queue,touched);
--> statement-breakpoint
CREATE TABLE orders (
 ref TEXT PRIMARY KEY, owner TEXT NOT NULL, sku TEXT NOT NULL, coins INTEGER NOT NULL,
 provider_id TEXT UNIQUE, amount INTEGER NOT NULL, paid INTEGER NOT NULL DEFAULT 0,
 created INTEGER NOT NULL, environment TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX wallet_orders ON orders(owner,environment);
--> statement-breakpoint
CREATE TABLE wardrobe (
 owner TEXT NOT NULL, item TEXT NOT NULL, cost INTEGER NOT NULL, environment TEXT NOT NULL,
 PRIMARY KEY(owner,item,environment)
);
