-- BriefReady auth ownership migration: adds owner_id to projects and updates create_project RPC.
-- Leaves 0001_initial_schema.sql untouched. Existing rows keep owner_id = NULL.

begin;

alter table public.projects
    add column if not exists owner_id uuid references auth.users(id) on delete cascade;

create index if not exists idx_projects_owner_updated
    on public.projects(owner_id, updated_at desc);

-- Replace the 8-argument create_project RPC so unowned projects cannot be created.
drop function if exists public.create_project(
    text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb
);

create function public.create_project(
    p_owner_id uuid,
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
    if p_owner_id is null then
        raise exception 'owner_id is required';
    end if;

    insert into public.projects (
        owner_id, title, brief, checklist, questions, mail_draft, vague_terms
    )
    values (
        p_owner_id, p_title, p_brief, p_checklist, p_questions, p_mail_draft, p_vague_terms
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

revoke all on function public.create_project(
    uuid, text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb
) from public, anon, authenticated;

grant execute on function public.create_project(
    uuid, text, text, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb
) to service_role;

commit;
