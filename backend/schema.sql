-- Run this in your Supabase SQL editor to create the required tables.

create table if not exists wardrobe_items (
  id            text primary key,
  "userId"      text not null,
  name          text not null,
  category      text not null,
  "subCategory" text,
  image         text not null,
  colors        text[],
  occasions     text[],
  styles        text[],
  notes         text,
  "createdAt"   timestamptz default now()
);
create index if not exists wardrobe_items_user_idx on wardrobe_items ("userId");

create table if not exists saved_outfits (
  id                   text primary key,
  "userId"             text not null,
  name                 text not null,
  "itemIds"            text[],
  occasion             text,
  "compositeImageUrl"  text,
  "createdAt"          timestamptz default now()
);
create index if not exists saved_outfits_user_idx on saved_outfits ("userId");

create table if not exists favourite_outfits (
  id                   text primary key,
  "userId"             text not null,
  name                 text not null,
  "itemIds"            text[],
  occasion             text,
  "compositeImageUrl"  text,
  "createdAt"          timestamptz default now()
);
create index if not exists favourite_outfits_user_idx on favourite_outfits ("userId");

create table if not exists calendar_events (
  id           text primary key,
  "userId"     text not null,
  date         text not null,
  "outfitName" text not null,
  "outfitType" text not null,
  "itemIds"    text[],
  notes        text,
  "createdAt"  timestamptz default now()
);
create index if not exists calendar_events_user_idx on calendar_events ("userId");
create index if not exists calendar_events_user_date_idx on calendar_events ("userId", date);

-- Migration: add itemIds column if upgrading from old schema
alter table calendar_events add column if not exists "itemIds" text[];
-- Migration: drop old unique constraint to allow multiple outfits per day (max 2 enforced in app)
alter table calendar_events drop constraint if exists calendar_events_userid_date_key;

-- Migration: remove seasons, add styles column
alter table wardrobe_items drop column if exists seasons;
alter table wardrobe_items add column if not exists styles text[];

create table if not exists user_preferences (
  "userId" text primary key,
  styles   text[],
  colors   text[]
);
