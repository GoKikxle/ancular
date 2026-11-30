-- Face matching with Amazon Rekognition ("v3" events).
-- Faces are stored in an AWS collection per event; we keep each face's AWS id and box.
-- Selfies are searched on AWS and never stored.

begin;

alter table public.events drop constraint if exists events_face_model_check;
alter table public.events add constraint events_face_model_check check (face_model in ('v1', 'v2', 'v3'));

alter table public.faces add column if not exists rk_face_id text;
alter table public.faces drop constraint if exists faces_one_code;
alter table public.faces add constraint faces_one_code check (
  (case when embedding is not null then 1 else 0 end)
  + (case when embedding_v2 is not null then 1 else 0 end)
  + (case when rk_face_id is not null then 1 else 0 end) = 1
);
create index if not exists faces_rk_idx on public.faces (rk_face_id) where rk_face_id is not null;

commit;
