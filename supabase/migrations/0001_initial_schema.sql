-- BriefReady initial schema: tables, constraints, RLS, and transactional create_project RPC
-- For a new, empty Supabase project only. If anything below fails, nothing is kept.

begin;

do $$
begin
    if to_regclass('public.projects') is not null
        or to_regclass('public.messages') is not null
        or to_regclass('public.items') is not null
        or to_regprocedure('public.set_updated_at()') is not null
    then
        raise exception 'BriefReady migration stopped: projects, messages, items or set_updated_at() already exists in schema public. Nothing was changed.';
    end if;
end;
$$;

create table public.projects (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    brief jsonb not null,
    checklist jsonb not null,
    questions jsonb not null,
    mail_draft jsonb not null,
    vague_terms jsonb not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.messages (
    id uuid primary key default gen_random_uuid(),
    project_id uuid not null references public.projects(id) on delete cascade,
    position integer not null check (position >= 1),
    original_text text not null check (char_length(original_text) between 1 and 10000),
    created_at timestamptz not null default now(),
    unique (project_id, position)
);

create table public.items (
    project_id uuid not null references public.projects(id) on delete cascade,
    item_id text not null,
    message_id uuid not null references public.messages(id) on delete cascade,
    position integer not null check (position >= 1),
    category text not null check (
        category in (
            'deliverable', 'feature', 'design', 'content',
            'deadline', 'budget', 'constraint', 'responsibility', 'other'
        )
    ),
    text text not null,
    status text not null check (status in ('confirmed', 'unclear', 'missing')),
    quote text,
    note text,
    primary key (project_id, item_id),
    check (
        (status in ('confirmed', 'unclear') and quote is not null and btrim(quote) <> '')
        or (status = 'missing' and quote is null)
    )
);

create index idx_items_message_id on public.items(message_id);
create index idx_items_project_position on public.items(project_id, position);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create trigger trg_projects_updated_at
before update on public.projects
for each row
execute function public.set_updated_at();

-- Step 2: Row Level Security (no public policies; secret key only)
alter table public.projects enable row level security;
alter table public.messages enable row level security;
alter table public.items enable row level security;

-- Table access: only the backend's secret key (service_role)
revoke all on table public.projects, public.messages, public.items
from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.projects, public.messages, public.items
to service_role;

-- Step 3: Atomic create_project RPC
create function public.create_project(
    p_title text,
    p_original_text text,
    p_brief jsonb,
    p_checklist jsonb,
    p_questions jsonb,
    p_mail_draft jsonb,
    p_vague_terms jsonb,
    p_items jsonb
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
    v_project public.projects%rowtype;
    v_message_id uuid;
begin
    insert into public.projects (
        title, brief, checklist, questions, mail_draft, vague_terms
    )
    values (
        p_title, p_brief, p_checklist, p_questions, p_mail_draft, p_vague_terms
    )
    returning * into v_project;

    insert into public.messages (project_id, position, original_text)
    values (v_project.id, 1, p_original_text)
    returning id into v_message_id;

    insert into public.items (
        project_id, item_id, message_id, position,
        category, text, status, quote, note
    )
    select
        v_project.id,
        item->>'id',
        v_message_id,
        ord::integer,
        item->>'category',
        item->>'text',
        item->>'status',
        item->>'quote',
        item->>'note'
    from jsonb_array_elements(p_items) with ordinality as t(item, ord);

    return jsonb_build_object(
        'id', v_project.id,
        'title', v_project.title,
        'original_message', p_original_text,
        'brief', v_project.brief,
        'checklist', v_project.checklist,
        'questions', v_project.questions,
        'mail_draft', v_project.mail_draft,
        'vague_terms', v_project.vague_terms,
        'created_at', v_project.created_at,
        'updated_at', v_project.updated_at
    );
end;
$$;

revoke all on function public.create_project(text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) from public;
revoke all on function public.create_project(text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) from anon;
revoke all on function public.create_project(text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) from authenticated;
grant execute on function public.create_project(text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;

commit;
