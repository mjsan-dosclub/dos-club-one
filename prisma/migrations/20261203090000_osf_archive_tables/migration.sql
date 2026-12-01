-- M3a: OSF data archive (DC-033, DC-036). Structure generated from the owner's schema-only Neon dump (docs/osf/osf-schema.sql),
-- moved into schema `osf` so nothing in `public` or `one` is touched. `admins` is not recreated: admin ids stay plain integers.
CREATE SCHEMA IF NOT EXISTS osf;

CREATE TABLE osf.admin_login_attempts (
    username_key text NOT NULL,
    failures smallint DEFAULT 0 NOT NULL,
    first_failure_at timestamp with time zone DEFAULT now() NOT NULL,
    locked_until timestamp with time zone
);

CREATE TABLE osf.attendance_audit (
    id integer NOT NULL,
    episode_id integer NOT NULL,
    registration_id integer,
    action text NOT NULL,
    detail text NOT NULL,
    admin_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE SEQUENCE osf.attendance_audit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.attendance_audit_id_seq OWNED BY osf.attendance_audit.id;

CREATE TABLE osf.attendance_overrides (
    registration_id integer NOT NULL,
    status text NOT NULL,
    note text NOT NULL,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT attendance_overrides_status_check CHECK ((status = ANY (ARRAY['present'::text, 'absent'::text, 'partial'::text])))
);

CREATE TABLE osf.attendance_participants (
    id text NOT NULL,
    episode_id integer NOT NULL,
    registration_id integer,
    registrant_id text,
    email text,
    name text DEFAULT ''::text NOT NULL,
    join_time timestamp with time zone,
    leave_time timestamp with time zone,
    duration_seconds integer NOT NULL,
    match_method text DEFAULT 'unmatched'::text NOT NULL,
    duplicate_of text,
    review_note text,
    reviewed_by integer,
    reviewed_at timestamp with time zone
);

CREATE TABLE osf.attendance_syncs (
    episode_id integer NOT NULL,
    meeting_uuid text NOT NULL,
    threshold_minutes integer DEFAULT 30 NOT NULL,
    source text NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    synced_by integer,
    report_complete boolean DEFAULT false NOT NULL
);

CREATE TABLE osf.attendance_tasks (
    episode_id integer NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    next_attempt_at timestamp with time zone DEFAULT now() NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    last_error text
);

CREATE TABLE osf.domains (
    key text NOT NULL,
    label text NOT NULL,
    sort smallint DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT domains_key_check CHECK ((key ~ '^[a-z0-9_]{1,40}$'::text)),
    CONSTRAINT domains_label_check CHECK (((length(btrim(label)) >= 1) AND (length(btrim(label)) <= 40)))
);

CREATE TABLE osf.episode_registrations (
    id integer NOT NULL,
    student_id integer,
    episode_id integer,
    registered_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    whatsapp_opt_in boolean,
    whatsapp_consent_at timestamp with time zone,
    whatsapp_notice_version text,
    whatsapp_notice_text text,
    whatsapp_consent_number text,
    whatsapp_consent_source text,
    whatsapp_withdrawn_at timestamp with time zone,
    whatsapp_withdrawn_by integer,
    whatsapp_withdrawal_source text,
    added_by_admin_id integer
);

CREATE SEQUENCE osf.episode_registrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.episode_registrations_id_seq OWNED BY osf.episode_registrations.id;

CREATE TABLE osf.episode_speakers (
    episode_id integer NOT NULL,
    speaker_id integer NOT NULL,
    sort smallint DEFAULT 0 NOT NULL,
    CONSTRAINT episode_speakers_sort_check CHECK (((sort >= 0) AND (sort <= 20)))
);

CREATE TABLE osf.episode_trash (
    id uuid NOT NULL,
    episode_id integer NOT NULL,
    episode_number integer NOT NULL,
    title text NOT NULL,
    snapshot jsonb NOT NULL,
    deleted_at timestamp with time zone DEFAULT now() NOT NULL,
    deleted_by integer,
    restored_at timestamp with time zone,
    restored_by integer
);

CREATE TABLE osf.episodes (
    id integer NOT NULL,
    episode_number integer,
    title character varying(255),
    description text,
    event_date timestamp without time zone,
    event_time character varying(50),
    presenter_name character varying(255),
    presenter_designation character varying(255),
    presenter_photo_url text,
    is_active boolean DEFAULT true,
    cover_photo_url text,
    past_cover_photo_url text,
    meta_description text,
    event_mode character varying(50) DEFAULT 'Online'::character varying,
    reminder_sent boolean DEFAULT false,
    is_registration_open boolean DEFAULT true,
    zoom_meeting_id character varying(11),
    is_silent boolean DEFAULT false NOT NULL,
    starting_now_sent boolean DEFAULT false NOT NULL,
    is_test boolean DEFAULT false NOT NULL,
    archived_at timestamp with time zone,
    domain text,
    agenda jsonb DEFAULT '[]'::jsonb NOT NULL,
    short_blurb text,
    recap text,
    lounge_notes text,
    recording_url text,
    materials jsonb DEFAULT '[]'::jsonb NOT NULL,
    CONSTRAINT episodes_agenda_check CHECK ((jsonb_typeof(agenda) = 'array'::text)),
    CONSTRAINT episodes_lounge_notes_check CHECK (((lounge_notes IS NULL) OR (length(lounge_notes) <= 20000))),
    CONSTRAINT episodes_materials_check CHECK ((jsonb_typeof(materials) = 'array'::text)),
    CONSTRAINT episodes_recap_check CHECK (((recap IS NULL) OR (length(recap) <= 4000))),
    CONSTRAINT episodes_recording_url_check CHECK (((recording_url IS NULL) OR (recording_url ~ '^https://'::text))),
    CONSTRAINT episodes_short_blurb_check CHECK (((short_blurb IS NULL) OR (length(short_blurb) <= 200)))
);

CREATE SEQUENCE osf.episodes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.episodes_id_seq OWNED BY osf.episodes.id;

CREATE TABLE osf.hall_of_fame (
    id integer NOT NULL,
    episode_id integer NOT NULL,
    award text NOT NULL,
    registration_id integer,
    display_name text NOT NULL,
    college text,
    stat text,
    photo_url text,
    consent_confirmed boolean DEFAULT false NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT hall_of_fame_award_check CHECK ((award = ANY (ARRAY['first_to_register'::text, 'stayed_longest'::text, 'most_interactive'::text]))),
    CONSTRAINT hall_of_fame_check CHECK (((NOT is_published) OR consent_confirmed)),
    CONSTRAINT hall_of_fame_college_check CHECK (((college IS NULL) OR (length(college) <= 160))),
    CONSTRAINT hall_of_fame_display_name_check CHECK (((length(btrim(display_name)) >= 1) AND (length(btrim(display_name)) <= 120))),
    CONSTRAINT hall_of_fame_stat_check CHECK (((stat IS NULL) OR (length(stat) <= 80)))
);

CREATE SEQUENCE osf.hall_of_fame_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.hall_of_fame_id_seq OWNED BY osf.hall_of_fame.id;

CREATE TABLE osf.invite_batches (
    id uuid NOT NULL,
    campaign_id uuid NOT NULL,
    group_id text,
    provider_campaign_id text,
    status text DEFAULT 'preparing'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    last_error text,
    provider_diagnostic jsonb
);

CREATE TABLE osf.invite_campaigns (
    id uuid NOT NULL,
    episode_id integer NOT NULL,
    subject text NOT NULL,
    body text NOT NULL,
    batch_size integer NOT NULL,
    interval_minutes integer NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    next_batch_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by integer,
    last_error text,
    reports_synced_at timestamp with time zone,
    pause_after_first_batch boolean DEFAULT true NOT NULL,
    pilot_reviewed_at timestamp with time zone,
    deleted_at timestamp with time zone,
    deleted_by integer,
    started_at timestamp with time zone,
    CONSTRAINT invite_campaigns_batch_size_check CHECK (((batch_size >= 1) AND (batch_size <= 200))),
    CONSTRAINT invite_campaigns_interval_minutes_check CHECK (((interval_minutes >= 1) AND (interval_minutes <= 1440))),
    CONSTRAINT invite_campaigns_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'running'::text, 'paused'::text, 'completed'::text])))
);

CREATE TABLE osf.invite_delivery_imports (
    id integer NOT NULL,
    campaign_id uuid,
    imported_by integer,
    imported_at timestamp with time zone DEFAULT now() NOT NULL,
    row_count integer NOT NULL
);

CREATE SEQUENCE osf.invite_delivery_imports_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.invite_delivery_imports_id_seq OWNED BY osf.invite_delivery_imports.id;

CREATE TABLE osf.invite_recipients (
    id integer NOT NULL,
    campaign_id uuid NOT NULL,
    batch_id uuid,
    email text NOT NULL,
    full_name text DEFAULT ''::text NOT NULL,
    college text DEFAULT ''::text NOT NULL,
    department text DEFAULT ''::text NOT NULL,
    year text DEFAULT ''::text NOT NULL,
    send_status text DEFAULT 'queued'::text NOT NULL,
    skip_reason text,
    sent_at timestamp with time zone,
    opened_at timestamp with time zone,
    clicked_at timestamp with time zone,
    hard_bounced_at timestamp with time zone,
    soft_bounced_at timestamp with time zone,
    unsubscribed_at timestamp with time zone,
    complained_at timestamp with time zone,
    delivered_at timestamp with time zone,
    delivery_source text
);

CREATE SEQUENCE osf.invite_recipients_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.invite_recipients_id_seq OWNED BY osf.invite_recipients.id;

CREATE TABLE osf.invite_sent_history (
    episode_id integer NOT NULL,
    email text NOT NULL
);

CREATE TABLE osf.invite_suppressions (
    email text NOT NULL,
    reason text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE osf.lounge_codes (
    id integer NOT NULL,
    student_id integer NOT NULL,
    code_hash text NOT NULL,
    attempts smallint DEFAULT 0 NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    episode_number integer
);

CREATE SEQUENCE osf.lounge_codes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.lounge_codes_id_seq OWNED BY osf.lounge_codes.id;

CREATE TABLE osf.mobile_devices (
    id integer NOT NULL,
    token text NOT NULL,
    platform text DEFAULT 'android'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mobile_devices_platform_check CHECK ((platform = ANY (ARRAY['android'::text, 'ios'::text]))),
    CONSTRAINT mobile_devices_token_check CHECK (((length(token) >= 20) AND (length(token) <= 4096)))
);

CREATE SEQUENCE osf.mobile_devices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.mobile_devices_id_seq OWNED BY osf.mobile_devices.id;

CREATE TABLE osf.push_notification_history (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    body text NOT NULL,
    url text,
    type character varying(50) NOT NULL,
    sent_at timestamp with time zone DEFAULT now()
);

CREATE SEQUENCE osf.push_notification_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.push_notification_history_id_seq OWNED BY osf.push_notification_history.id;

CREATE TABLE osf.push_subscriptions (
    id integer NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    welcome_sent boolean DEFAULT false
);

CREATE SEQUENCE osf.push_subscriptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.push_subscriptions_id_seq OWNED BY osf.push_subscriptions.id;

CREATE TABLE osf.registrations (
    id integer NOT NULL,
    "timestamp" timestamp without time zone,
    email character varying(255),
    full_name character varying(255),
    gender character varying(50),
    college character varying(255),
    year_of_study character varying(50),
    department character varying(255),
    whatsapp_number character varying(50),
    is_dos_club_member character varying(50),
    excited_topic text,
    degree character varying(255),
    episode_number integer
);

CREATE SEQUENCE osf.registrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.registrations_id_seq OWNED BY osf.registrations.id;

CREATE TABLE osf.site_settings (
    key text NOT NULL,
    value jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by integer
);

CREATE TABLE osf.speaker_applications (
    id integer NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    role_company text NOT NULL,
    link text,
    title text NOT NULL,
    domain text,
    abstract text NOT NULL,
    preferred_fridays date[] DEFAULT '{}'::date[] NOT NULL,
    status text DEFAULT 'new'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    mobile_number text,
    preferred_call_time text,
    speaker_role text,
    company text,
    deleted_at timestamp with time zone,
    dedupe_key text,
    mobile_dedupe_key text,
    thank_you_status text DEFAULT 'not_requested'::text NOT NULL,
    thank_you_attempted_at timestamp with time zone,
    thank_you_sent_at timestamp with time zone,
    thank_you_message_id text,
    thank_you_error text,
    CONSTRAINT speaker_applications_abstract_check CHECK (((length(btrim(abstract)) >= 1) AND (length(btrim(abstract)) <= 2000))),
    CONSTRAINT speaker_applications_company_check CHECK (((company IS NULL) OR (length(company) <= 160))),
    CONSTRAINT speaker_applications_email_check CHECK ((length(email) <= 254)),
    CONSTRAINT speaker_applications_link_check CHECK (((link IS NULL) OR (length(link) <= 300))),
    CONSTRAINT speaker_applications_mobile_number_check CHECK (((mobile_number IS NULL) OR (mobile_number ~ '^\+[1-9][0-9]{6,14}$'::text))),
    CONSTRAINT speaker_applications_name_check CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 120))),
    CONSTRAINT speaker_applications_preferred_call_time_check CHECK (((preferred_call_time IS NULL) OR (preferred_call_time = ANY (ARRAY['9 AM–12 PM'::text, '1 PM–4 PM'::text, '5 PM–8 PM'::text])))),
    CONSTRAINT speaker_applications_role_company_check CHECK (((length(btrim(role_company)) >= 1) AND (length(btrim(role_company)) <= 160))),
    CONSTRAINT speaker_applications_speaker_role_check CHECK (((speaker_role IS NULL) OR (length(speaker_role) <= 160))),
    CONSTRAINT speaker_applications_status_check CHECK ((status = ANY (ARRAY['new'::text, 'contacted'::text, 'scheduled'::text, 'declined'::text]))),
    CONSTRAINT speaker_applications_thank_you_status_check CHECK ((thank_you_status = ANY (ARRAY['not_requested'::text, 'pending'::text, 'sending'::text, 'sent'::text, 'failed'::text, 'unknown'::text, 'skipped'::text]))),
    CONSTRAINT speaker_applications_title_check CHECK (((length(btrim(title)) >= 1) AND (length(btrim(title)) <= 160)))
);

CREATE SEQUENCE osf.speaker_applications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.speaker_applications_id_seq OWNED BY osf.speaker_applications.id;

CREATE TABLE osf.speakers (
    id integer NOT NULL,
    name text NOT NULL,
    honorific text,
    designation text,
    company text,
    bio text,
    photo_url text,
    linkedin_url text,
    domains text[] DEFAULT '{}'::text[] NOT NULL,
    is_published boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_featured boolean DEFAULT false NOT NULL,
    CONSTRAINT speakers_bio_check CHECK (((bio IS NULL) OR (length(bio) <= 1200))),
    CONSTRAINT speakers_company_check CHECK (((company IS NULL) OR (length(company) <= 160))),
    CONSTRAINT speakers_designation_check CHECK (((designation IS NULL) OR (length(designation) <= 160))),
    CONSTRAINT speakers_honorific_check CHECK (((honorific IS NULL) OR (length(honorific) <= 20))),
    CONSTRAINT speakers_linkedin_url_check CHECK (((linkedin_url IS NULL) OR (linkedin_url ~ '^https://([a-z]+\.)?linkedin\.com/'::text))),
    CONSTRAINT speakers_name_check CHECK (((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 120)))
);

CREATE SEQUENCE osf.speakers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.speakers_id_seq OWNED BY osf.speakers.id;

CREATE TABLE osf.students (
    id integer NOT NULL,
    email character varying(255),
    whatsapp_number character varying(50),
    full_name character varying(255),
    gender character varying(50),
    college character varying(255),
    degree character varying(255),
    department character varying(255),
    year_of_study character varying(50),
    is_dos_club_member character varying(50),
    excited_topic text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    country_code character varying(10) DEFAULT '+91'::character varying
);

CREATE SEQUENCE osf.students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.students_id_seq OWNED BY osf.students.id;

CREATE TABLE osf.tips (
    id integer NOT NULL,
    text text NOT NULL,
    episode_id integer,
    speaker_id integer,
    domain text,
    is_tip_of_week boolean DEFAULT false NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT tips_text_check CHECK (((length(btrim(text)) >= 1) AND (length(btrim(text)) <= 500)))
);

CREATE SEQUENCE osf.tips_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE osf.tips_id_seq OWNED BY osf.tips.id;

CREATE TABLE osf.zoom_registration_jobs (
    registration_id integer NOT NULL,
    meeting_id character varying(11) NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    next_attempt_at timestamp with time zone DEFAULT now() NOT NULL,
    registrant_id text,
    join_url text,
    last_error text,
    invitation_status text DEFAULT 'pending'::text NOT NULL,
    invitation_sent_at timestamp with time zone,
    invitation_message_id text,
    zoom_registered_at timestamp with time zone,
    CONSTRAINT zoom_registration_jobs_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'registered'::text])))
);

ALTER TABLE ONLY osf.attendance_audit ALTER COLUMN id SET DEFAULT nextval('osf.attendance_audit_id_seq'::regclass);

ALTER TABLE ONLY osf.episode_registrations ALTER COLUMN id SET DEFAULT nextval('osf.episode_registrations_id_seq'::regclass);

ALTER TABLE ONLY osf.episodes ALTER COLUMN id SET DEFAULT nextval('osf.episodes_id_seq'::regclass);

ALTER TABLE ONLY osf.hall_of_fame ALTER COLUMN id SET DEFAULT nextval('osf.hall_of_fame_id_seq'::regclass);

ALTER TABLE ONLY osf.invite_delivery_imports ALTER COLUMN id SET DEFAULT nextval('osf.invite_delivery_imports_id_seq'::regclass);

ALTER TABLE ONLY osf.invite_recipients ALTER COLUMN id SET DEFAULT nextval('osf.invite_recipients_id_seq'::regclass);

ALTER TABLE ONLY osf.lounge_codes ALTER COLUMN id SET DEFAULT nextval('osf.lounge_codes_id_seq'::regclass);

ALTER TABLE ONLY osf.mobile_devices ALTER COLUMN id SET DEFAULT nextval('osf.mobile_devices_id_seq'::regclass);

ALTER TABLE ONLY osf.push_notification_history ALTER COLUMN id SET DEFAULT nextval('osf.push_notification_history_id_seq'::regclass);

ALTER TABLE ONLY osf.push_subscriptions ALTER COLUMN id SET DEFAULT nextval('osf.push_subscriptions_id_seq'::regclass);

ALTER TABLE ONLY osf.registrations ALTER COLUMN id SET DEFAULT nextval('osf.registrations_id_seq'::regclass);

ALTER TABLE ONLY osf.speaker_applications ALTER COLUMN id SET DEFAULT nextval('osf.speaker_applications_id_seq'::regclass);

ALTER TABLE ONLY osf.speakers ALTER COLUMN id SET DEFAULT nextval('osf.speakers_id_seq'::regclass);

ALTER TABLE ONLY osf.students ALTER COLUMN id SET DEFAULT nextval('osf.students_id_seq'::regclass);

ALTER TABLE ONLY osf.tips ALTER COLUMN id SET DEFAULT nextval('osf.tips_id_seq'::regclass);

ALTER TABLE ONLY osf.admin_login_attempts
    ADD CONSTRAINT admin_login_attempts_pkey PRIMARY KEY (username_key);

ALTER TABLE ONLY osf.attendance_audit
    ADD CONSTRAINT attendance_audit_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.attendance_overrides
    ADD CONSTRAINT attendance_overrides_pkey PRIMARY KEY (registration_id);

ALTER TABLE ONLY osf.attendance_participants
    ADD CONSTRAINT attendance_participants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.attendance_syncs
    ADD CONSTRAINT attendance_syncs_pkey PRIMARY KEY (episode_id);

ALTER TABLE ONLY osf.attendance_tasks
    ADD CONSTRAINT attendance_tasks_pkey PRIMARY KEY (episode_id);

ALTER TABLE ONLY osf.domains
    ADD CONSTRAINT domains_pkey PRIMARY KEY (key);

ALTER TABLE ONLY osf.episode_registrations
    ADD CONSTRAINT episode_registrations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.episode_speakers
    ADD CONSTRAINT episode_speakers_pkey PRIMARY KEY (episode_id, speaker_id);

ALTER TABLE ONLY osf.episode_trash
    ADD CONSTRAINT episode_trash_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.episodes
    ADD CONSTRAINT episodes_episode_number_key UNIQUE (episode_number);

ALTER TABLE ONLY osf.episodes
    ADD CONSTRAINT episodes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.hall_of_fame
    ADD CONSTRAINT hall_of_fame_episode_id_award_key UNIQUE (episode_id, award);

ALTER TABLE ONLY osf.hall_of_fame
    ADD CONSTRAINT hall_of_fame_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.invite_batches
    ADD CONSTRAINT invite_batches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.invite_campaigns
    ADD CONSTRAINT invite_campaigns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.invite_delivery_imports
    ADD CONSTRAINT invite_delivery_imports_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.invite_recipients
    ADD CONSTRAINT invite_recipients_campaign_id_email_key UNIQUE (campaign_id, email);

ALTER TABLE ONLY osf.invite_recipients
    ADD CONSTRAINT invite_recipients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.invite_sent_history
    ADD CONSTRAINT invite_sent_history_pkey PRIMARY KEY (episode_id, email);

ALTER TABLE ONLY osf.invite_suppressions
    ADD CONSTRAINT invite_suppressions_pkey PRIMARY KEY (email);

ALTER TABLE ONLY osf.lounge_codes
    ADD CONSTRAINT lounge_codes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.mobile_devices
    ADD CONSTRAINT mobile_devices_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.mobile_devices
    ADD CONSTRAINT mobile_devices_token_key UNIQUE (token);

ALTER TABLE ONLY osf.push_notification_history
    ADD CONSTRAINT push_notification_history_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.push_subscriptions
    ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);

ALTER TABLE ONLY osf.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.registrations
    ADD CONSTRAINT registrations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.site_settings
    ADD CONSTRAINT site_settings_pkey PRIMARY KEY (key);

ALTER TABLE ONLY osf.speaker_applications
    ADD CONSTRAINT speaker_applications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.speakers
    ADD CONSTRAINT speakers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.students
    ADD CONSTRAINT students_email_key UNIQUE (email);

ALTER TABLE ONLY osf.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.students
    ADD CONSTRAINT students_whatsapp_number_key UNIQUE (whatsapp_number);

ALTER TABLE ONLY osf.tips
    ADD CONSTRAINT tips_pkey PRIMARY KEY (id);

ALTER TABLE ONLY osf.zoom_registration_jobs
    ADD CONSTRAINT zoom_registration_jobs_pkey PRIMARY KEY (registration_id);

CREATE INDEX attendance_participants_episode_idx ON osf.attendance_participants USING btree (episode_id);

CREATE INDEX attendance_participants_registration_idx ON osf.attendance_participants USING btree (registration_id);

CREATE UNIQUE INDEX domains_label_unique ON osf.domains USING btree (lower(btrim(label)));

CREATE INDEX episode_speakers_speaker_idx ON osf.episode_speakers USING btree (speaker_id);

CREATE INDEX er_episode_recent_idx ON osf.episode_registrations USING btree (episode_id, registered_at DESC, id DESC);

CREATE INDEX er_recent_idx ON osf.episode_registrations USING btree (registered_at DESC, id DESC);

CREATE INDEX er_student_activity_idx ON osf.episode_registrations USING btree (student_id, registered_at DESC);

CREATE INDEX invite_recipients_campaign_idx ON osf.invite_recipients USING btree (campaign_id, send_status);

CREATE INDEX lounge_codes_student_idx ON osf.lounge_codes USING btree (student_id, created_at DESC);

CREATE INDEX speaker_applications_status_idx ON osf.speaker_applications USING btree (status, created_at DESC);

CREATE INDEX speaker_pitch_active_idx ON osf.speaker_applications USING btree (status, created_at DESC) WHERE (deleted_at IS NULL);

CREATE UNIQUE INDEX speaker_pitch_dedupe_idx ON osf.speaker_applications USING btree (dedupe_key);

CREATE UNIQUE INDEX speaker_pitch_mobile_dedupe_idx ON osf.speaker_applications USING btree (mobile_dedupe_key);

CREATE INDEX speaker_receipt_pending_idx ON osf.speaker_applications USING btree (id) WHERE (thank_you_status = 'pending'::text);

CREATE UNIQUE INDEX speakers_name_unique ON osf.speakers USING btree (lower(btrim(name)));

CREATE INDEX students_email_normalized_idx ON osf.students USING btree (lower(TRIM(BOTH FROM email)));

CREATE UNIQUE INDEX tips_single_tip_of_week ON osf.tips USING btree (is_tip_of_week) WHERE is_tip_of_week;

ALTER TABLE ONLY osf.attendance_audit
    ADD CONSTRAINT attendance_audit_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id);

ALTER TABLE ONLY osf.attendance_overrides
    ADD CONSTRAINT attendance_overrides_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES osf.episode_registrations(id) ON DELETE CASCADE;

ALTER TABLE ONLY osf.attendance_participants
    ADD CONSTRAINT attendance_participants_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id);

ALTER TABLE ONLY osf.attendance_participants
    ADD CONSTRAINT attendance_participants_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES osf.episode_registrations(id) ON DELETE SET NULL;

ALTER TABLE ONLY osf.attendance_syncs
    ADD CONSTRAINT attendance_syncs_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id);

ALTER TABLE ONLY osf.attendance_tasks
    ADD CONSTRAINT attendance_tasks_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id);

ALTER TABLE ONLY osf.episode_registrations
    ADD CONSTRAINT episode_registrations_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id);

ALTER TABLE ONLY osf.episode_registrations
    ADD CONSTRAINT episode_registrations_student_id_fkey FOREIGN KEY (student_id) REFERENCES osf.students(id);

ALTER TABLE ONLY osf.episode_speakers
    ADD CONSTRAINT episode_speakers_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id) ON DELETE CASCADE;

ALTER TABLE ONLY osf.episode_speakers
    ADD CONSTRAINT episode_speakers_speaker_id_fkey FOREIGN KEY (speaker_id) REFERENCES osf.speakers(id) ON DELETE RESTRICT;

ALTER TABLE ONLY osf.hall_of_fame
    ADD CONSTRAINT hall_of_fame_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id) ON DELETE CASCADE;

ALTER TABLE ONLY osf.invite_batches
    ADD CONSTRAINT invite_batches_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES osf.invite_campaigns(id) ON DELETE CASCADE;

ALTER TABLE ONLY osf.invite_campaigns
    ADD CONSTRAINT invite_campaigns_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id);

ALTER TABLE ONLY osf.invite_delivery_imports
    ADD CONSTRAINT invite_delivery_imports_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES osf.invite_campaigns(id);

ALTER TABLE ONLY osf.invite_recipients
    ADD CONSTRAINT invite_recipients_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES osf.invite_batches(id);

ALTER TABLE ONLY osf.invite_recipients
    ADD CONSTRAINT invite_recipients_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES osf.invite_campaigns(id) ON DELETE CASCADE;

ALTER TABLE ONLY osf.lounge_codes
    ADD CONSTRAINT lounge_codes_student_id_fkey FOREIGN KEY (student_id) REFERENCES osf.students(id) ON DELETE CASCADE;

ALTER TABLE ONLY osf.tips
    ADD CONSTRAINT tips_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES osf.episodes(id) ON DELETE SET NULL;

ALTER TABLE ONLY osf.tips
    ADD CONSTRAINT tips_speaker_id_fkey FOREIGN KEY (speaker_id) REFERENCES osf.speakers(id) ON DELETE SET NULL;

ALTER TABLE ONLY osf.zoom_registration_jobs
    ADD CONSTRAINT zoom_registration_jobs_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES osf.episode_registrations(id) ON DELETE CASCADE;

-- Same lockdown as schema `one`: Supabase Data API roles get nothing; RLS on with no policies; the app connects as owner.
DO $$
DECLARE t record; r text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'osf' LOOP
    EXECUTE format('ALTER TABLE osf.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA osf FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA osf FROM %I', r);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA osf FROM %I', r);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA osf REVOKE ALL ON TABLES FROM %I', r);
    END IF;
  END LOOP;
END $$;
