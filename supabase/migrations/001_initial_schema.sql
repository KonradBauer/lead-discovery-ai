-- Lead Finder MVP — initial schema
-- Run: npx supabase db push (requires supabase CLI + linked project)

create table if not exists searches (
  id uuid primary key default gen_random_uuid(),
  query text not null,
  location text not null,
  results_count int,
  created_at timestamptz not null default now()
);

create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  search_id uuid references searches(id) on delete set null,
  place_id text not null,
  name text not null,
  address text,
  phone text,
  website text,
  email text,
  category text,
  city text,
  performance_score int,
  performance_score_mobile int,
  performance_grade text,
  mobile_friendly boolean,
  pagespeed_checked_at timestamptz,
  email_generated text,
  status text not null default 'new',
  notes text,
  created_at timestamptz not null default now(),
  constraint leads_place_id_unique unique (place_id),
  constraint leads_status_check check (status in ('new', 'contacted', 'replied', 'won', 'lost')),
  constraint leads_grade_check check (
    performance_grade is null or
    performance_grade in ('A', 'B', 'C', 'F', 'N/A', 'error')
  )
);

create table if not exists email_logs (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id) on delete cascade,
  subject text,
  body text,
  recipient_email text,
  sent_at timestamptz not null default now()
);

-- Indexes for common filter/sort patterns
create index if not exists leads_status_idx on leads(status);
create index if not exists leads_performance_grade_idx on leads(performance_grade);
create index if not exists leads_city_idx on leads(city);
create index if not exists leads_search_id_idx on leads(search_id);
create index if not exists leads_created_at_idx on leads(created_at desc);
create index if not exists email_logs_lead_id_idx on email_logs(lead_id);
