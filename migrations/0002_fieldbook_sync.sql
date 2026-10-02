create table if not exists fieldbook_notes (
  user_id text not null,
  note_id text not null,
  payload jsonb not null,
  updated_at bigint not null,
  primary key (user_id, note_id)
);

create index if not exists fieldbook_notes_user_idx on fieldbook_notes (user_id);

create table if not exists fieldbook_attachments (
  user_id text not null,
  attachment_id text not null,
  note_id text not null,
  payload jsonb not null,
  updated_at bigint not null,
  primary key (user_id, attachment_id)
);

create index if not exists fieldbook_attachments_user_idx on fieldbook_attachments (user_id);
