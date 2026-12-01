--
-- PostgreSQL database dump
--

\restrict knSfdOGQTv5tL6AEFe2ijZgUV7RUmrASXrv55kNS2IQvntthLObWct9Vv8AQpiX

-- Dumped from database version 18.7 (84da7d8)
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: admin_login_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_login_attempts (
    username_key text NOT NULL,
    failures smallint DEFAULT 0 NOT NULL,
    first_failure_at timestamp with time zone DEFAULT now() NOT NULL,
    locked_until timestamp with time zone
);


--
-- Name: admins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admins (
    id integer NOT NULL,
    username character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL
);


--
-- Name: admins_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.admins_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: admins_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.admins_id_seq OWNED BY public.admins.id;


--
-- Name: attendance_audit; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_audit (
    id integer NOT NULL,
    episode_id integer NOT NULL,
    registration_id integer,
    action text NOT NULL,
    detail text NOT NULL,
    admin_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: attendance_audit_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.attendance_audit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: attendance_audit_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.attendance_audit_id_seq OWNED BY public.attendance_audit.id;


--
-- Name: attendance_overrides; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_overrides (
    registration_id integer NOT NULL,
    status text NOT NULL,
    note text NOT NULL,
    updated_by integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT attendance_overrides_status_check CHECK ((status = ANY (ARRAY['present'::text, 'absent'::text, 'partial'::text])))
);


--
-- Name: attendance_participants; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_participants (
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


--
-- Name: attendance_syncs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_syncs (
    episode_id integer NOT NULL,
    meeting_uuid text NOT NULL,
    threshold_minutes integer DEFAULT 30 NOT NULL,
    source text NOT NULL,
    synced_at timestamp with time zone DEFAULT now() NOT NULL,
    synced_by integer,
    report_complete boolean DEFAULT false NOT NULL
);


--
-- Name: attendance_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attendance_tasks (
    episode_id integer NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    next_attempt_at timestamp with time zone DEFAULT now() NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    last_error text
);


--
-- Name: domains; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.domains (
    key text NOT NULL,
    label text NOT NULL,
    sort smallint DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT domains_key_check CHECK ((key ~ '^[a-z0-9_]{1,40}$'::text)),
    CONSTRAINT domains_label_check CHECK (((length(btrim(label)) >= 1) AND (length(btrim(label)) <= 40)))
);


--
-- Name: episode_registrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.episode_registrations (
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


--
-- Name: episode_registrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.episode_registrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: episode_registrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.episode_registrations_id_seq OWNED BY public.episode_registrations.id;


--
-- Name: episode_speakers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.episode_speakers (
    episode_id integer NOT NULL,
    speaker_id integer NOT NULL,
    sort smallint DEFAULT 0 NOT NULL,
    CONSTRAINT episode_speakers_sort_check CHECK (((sort >= 0) AND (sort <= 20)))
);


--
-- Name: episode_trash; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.episode_trash (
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


--
-- Name: episodes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.episodes (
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


--
-- Name: episodes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.episodes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: episodes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.episodes_id_seq OWNED BY public.episodes.id;


--
-- Name: hall_of_fame; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hall_of_fame (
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


--
-- Name: hall_of_fame_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.hall_of_fame_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: hall_of_fame_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.hall_of_fame_id_seq OWNED BY public.hall_of_fame.id;


--
-- Name: invite_batches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_batches (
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


--
-- Name: invite_campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_campaigns (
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


--
-- Name: invite_delivery_imports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_delivery_imports (
    id integer NOT NULL,
    campaign_id uuid,
    imported_by integer,
    imported_at timestamp with time zone DEFAULT now() NOT NULL,
    row_count integer NOT NULL
);


--
-- Name: invite_delivery_imports_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.invite_delivery_imports_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: invite_delivery_imports_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.invite_delivery_imports_id_seq OWNED BY public.invite_delivery_imports.id;


--
-- Name: invite_recipients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_recipients (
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


--
-- Name: invite_recipients_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.invite_recipients_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: invite_recipients_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.invite_recipients_id_seq OWNED BY public.invite_recipients.id;


--
-- Name: invite_sent_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_sent_history (
    episode_id integer NOT NULL,
    email text NOT NULL
);


--
-- Name: invite_suppressions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invite_suppressions (
    email text NOT NULL,
    reason text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: lounge_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lounge_codes (
    id integer NOT NULL,
    student_id integer NOT NULL,
    code_hash text NOT NULL,
    attempts smallint DEFAULT 0 NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    episode_number integer
);


--
-- Name: lounge_codes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lounge_codes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lounge_codes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lounge_codes_id_seq OWNED BY public.lounge_codes.id;


--
-- Name: mobile_devices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mobile_devices (
    id integer NOT NULL,
    token text NOT NULL,
    platform text DEFAULT 'android'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT mobile_devices_platform_check CHECK ((platform = ANY (ARRAY['android'::text, 'ios'::text]))),
    CONSTRAINT mobile_devices_token_check CHECK (((length(token) >= 20) AND (length(token) <= 4096)))
);


--
-- Name: mobile_devices_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mobile_devices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mobile_devices_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mobile_devices_id_seq OWNED BY public.mobile_devices.id;


--
-- Name: push_notification_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_notification_history (
    id integer NOT NULL,
    title character varying(255) NOT NULL,
    body text NOT NULL,
    url text,
    type character varying(50) NOT NULL,
    sent_at timestamp with time zone DEFAULT now()
);


--
-- Name: push_notification_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.push_notification_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: push_notification_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.push_notification_history_id_seq OWNED BY public.push_notification_history.id;


--
-- Name: push_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_subscriptions (
    id integer NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    welcome_sent boolean DEFAULT false
);


--
-- Name: push_subscriptions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.push_subscriptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: push_subscriptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.push_subscriptions_id_seq OWNED BY public.push_subscriptions.id;


--
-- Name: registrations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.registrations (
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


--
-- Name: registrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.registrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: registrations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.registrations_id_seq OWNED BY public.registrations.id;


--
-- Name: site_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.site_settings (
    key text NOT NULL,
    value jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by integer
);


--
-- Name: speaker_applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.speaker_applications (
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


--
-- Name: speaker_applications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.speaker_applications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: speaker_applications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.speaker_applications_id_seq OWNED BY public.speaker_applications.id;


--
-- Name: speakers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.speakers (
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


--
-- Name: speakers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.speakers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: speakers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.speakers_id_seq OWNED BY public.speakers.id;


--
-- Name: students; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.students (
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


--
-- Name: students_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.students_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: students_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.students_id_seq OWNED BY public.students.id;


--
-- Name: tips; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tips (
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


--
-- Name: tips_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tips_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tips_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tips_id_seq OWNED BY public.tips.id;


--
-- Name: zoom_registration_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.zoom_registration_jobs (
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


--
-- Name: admins id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admins ALTER COLUMN id SET DEFAULT nextval('public.admins_id_seq'::regclass);


--
-- Name: attendance_audit id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_audit ALTER COLUMN id SET DEFAULT nextval('public.attendance_audit_id_seq'::regclass);


--
-- Name: episode_registrations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_registrations ALTER COLUMN id SET DEFAULT nextval('public.episode_registrations_id_seq'::regclass);


--
-- Name: episodes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episodes ALTER COLUMN id SET DEFAULT nextval('public.episodes_id_seq'::regclass);


--
-- Name: hall_of_fame id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hall_of_fame ALTER COLUMN id SET DEFAULT nextval('public.hall_of_fame_id_seq'::regclass);


--
-- Name: invite_delivery_imports id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_delivery_imports ALTER COLUMN id SET DEFAULT nextval('public.invite_delivery_imports_id_seq'::regclass);


--
-- Name: invite_recipients id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_recipients ALTER COLUMN id SET DEFAULT nextval('public.invite_recipients_id_seq'::regclass);


--
-- Name: lounge_codes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lounge_codes ALTER COLUMN id SET DEFAULT nextval('public.lounge_codes_id_seq'::regclass);


--
-- Name: mobile_devices id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mobile_devices ALTER COLUMN id SET DEFAULT nextval('public.mobile_devices_id_seq'::regclass);


--
-- Name: push_notification_history id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_notification_history ALTER COLUMN id SET DEFAULT nextval('public.push_notification_history_id_seq'::regclass);


--
-- Name: push_subscriptions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions ALTER COLUMN id SET DEFAULT nextval('public.push_subscriptions_id_seq'::regclass);


--
-- Name: registrations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.registrations ALTER COLUMN id SET DEFAULT nextval('public.registrations_id_seq'::regclass);


--
-- Name: speaker_applications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.speaker_applications ALTER COLUMN id SET DEFAULT nextval('public.speaker_applications_id_seq'::regclass);


--
-- Name: speakers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.speakers ALTER COLUMN id SET DEFAULT nextval('public.speakers_id_seq'::regclass);


--
-- Name: students id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students ALTER COLUMN id SET DEFAULT nextval('public.students_id_seq'::regclass);


--
-- Name: tips id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tips ALTER COLUMN id SET DEFAULT nextval('public.tips_id_seq'::regclass);


--
-- Name: admin_login_attempts admin_login_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_login_attempts
    ADD CONSTRAINT admin_login_attempts_pkey PRIMARY KEY (username_key);


--
-- Name: admins admins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_pkey PRIMARY KEY (id);


--
-- Name: admins admins_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admins
    ADD CONSTRAINT admins_username_key UNIQUE (username);


--
-- Name: attendance_audit attendance_audit_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_audit
    ADD CONSTRAINT attendance_audit_pkey PRIMARY KEY (id);


--
-- Name: attendance_overrides attendance_overrides_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_overrides
    ADD CONSTRAINT attendance_overrides_pkey PRIMARY KEY (registration_id);


--
-- Name: attendance_participants attendance_participants_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_participants
    ADD CONSTRAINT attendance_participants_pkey PRIMARY KEY (id);


--
-- Name: attendance_syncs attendance_syncs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_syncs
    ADD CONSTRAINT attendance_syncs_pkey PRIMARY KEY (episode_id);


--
-- Name: attendance_tasks attendance_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_tasks
    ADD CONSTRAINT attendance_tasks_pkey PRIMARY KEY (episode_id);


--
-- Name: domains domains_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.domains
    ADD CONSTRAINT domains_pkey PRIMARY KEY (key);


--
-- Name: episode_registrations episode_registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_registrations
    ADD CONSTRAINT episode_registrations_pkey PRIMARY KEY (id);


--
-- Name: episode_speakers episode_speakers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_speakers
    ADD CONSTRAINT episode_speakers_pkey PRIMARY KEY (episode_id, speaker_id);


--
-- Name: episode_trash episode_trash_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_trash
    ADD CONSTRAINT episode_trash_pkey PRIMARY KEY (id);


--
-- Name: episodes episodes_episode_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episodes
    ADD CONSTRAINT episodes_episode_number_key UNIQUE (episode_number);


--
-- Name: episodes episodes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episodes
    ADD CONSTRAINT episodes_pkey PRIMARY KEY (id);


--
-- Name: hall_of_fame hall_of_fame_episode_id_award_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hall_of_fame
    ADD CONSTRAINT hall_of_fame_episode_id_award_key UNIQUE (episode_id, award);


--
-- Name: hall_of_fame hall_of_fame_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hall_of_fame
    ADD CONSTRAINT hall_of_fame_pkey PRIMARY KEY (id);


--
-- Name: invite_batches invite_batches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_batches
    ADD CONSTRAINT invite_batches_pkey PRIMARY KEY (id);


--
-- Name: invite_campaigns invite_campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_campaigns
    ADD CONSTRAINT invite_campaigns_pkey PRIMARY KEY (id);


--
-- Name: invite_delivery_imports invite_delivery_imports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_delivery_imports
    ADD CONSTRAINT invite_delivery_imports_pkey PRIMARY KEY (id);


--
-- Name: invite_recipients invite_recipients_campaign_id_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_recipients
    ADD CONSTRAINT invite_recipients_campaign_id_email_key UNIQUE (campaign_id, email);


--
-- Name: invite_recipients invite_recipients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_recipients
    ADD CONSTRAINT invite_recipients_pkey PRIMARY KEY (id);


--
-- Name: invite_sent_history invite_sent_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_sent_history
    ADD CONSTRAINT invite_sent_history_pkey PRIMARY KEY (episode_id, email);


--
-- Name: invite_suppressions invite_suppressions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_suppressions
    ADD CONSTRAINT invite_suppressions_pkey PRIMARY KEY (email);


--
-- Name: lounge_codes lounge_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lounge_codes
    ADD CONSTRAINT lounge_codes_pkey PRIMARY KEY (id);


--
-- Name: mobile_devices mobile_devices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mobile_devices
    ADD CONSTRAINT mobile_devices_pkey PRIMARY KEY (id);


--
-- Name: mobile_devices mobile_devices_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mobile_devices
    ADD CONSTRAINT mobile_devices_token_key UNIQUE (token);


--
-- Name: push_notification_history push_notification_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_notification_history
    ADD CONSTRAINT push_notification_history_pkey PRIMARY KEY (id);


--
-- Name: push_subscriptions push_subscriptions_endpoint_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);


--
-- Name: push_subscriptions push_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: registrations registrations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.registrations
    ADD CONSTRAINT registrations_pkey PRIMARY KEY (id);


--
-- Name: site_settings site_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_settings
    ADD CONSTRAINT site_settings_pkey PRIMARY KEY (key);


--
-- Name: speaker_applications speaker_applications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.speaker_applications
    ADD CONSTRAINT speaker_applications_pkey PRIMARY KEY (id);


--
-- Name: speakers speakers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.speakers
    ADD CONSTRAINT speakers_pkey PRIMARY KEY (id);


--
-- Name: students students_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_email_key UNIQUE (email);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: students students_whatsapp_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_whatsapp_number_key UNIQUE (whatsapp_number);


--
-- Name: tips tips_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tips
    ADD CONSTRAINT tips_pkey PRIMARY KEY (id);


--
-- Name: zoom_registration_jobs zoom_registration_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.zoom_registration_jobs
    ADD CONSTRAINT zoom_registration_jobs_pkey PRIMARY KEY (registration_id);


--
-- Name: attendance_participants_episode_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX attendance_participants_episode_idx ON public.attendance_participants USING btree (episode_id);


--
-- Name: attendance_participants_registration_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX attendance_participants_registration_idx ON public.attendance_participants USING btree (registration_id);


--
-- Name: domains_label_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX domains_label_unique ON public.domains USING btree (lower(btrim(label)));


--
-- Name: episode_speakers_speaker_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX episode_speakers_speaker_idx ON public.episode_speakers USING btree (speaker_id);


--
-- Name: er_episode_recent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX er_episode_recent_idx ON public.episode_registrations USING btree (episode_id, registered_at DESC, id DESC);


--
-- Name: er_recent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX er_recent_idx ON public.episode_registrations USING btree (registered_at DESC, id DESC);


--
-- Name: er_student_activity_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX er_student_activity_idx ON public.episode_registrations USING btree (student_id, registered_at DESC);


--
-- Name: invite_recipients_campaign_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX invite_recipients_campaign_idx ON public.invite_recipients USING btree (campaign_id, send_status);


--
-- Name: lounge_codes_student_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lounge_codes_student_idx ON public.lounge_codes USING btree (student_id, created_at DESC);


--
-- Name: speaker_applications_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX speaker_applications_status_idx ON public.speaker_applications USING btree (status, created_at DESC);


--
-- Name: speaker_pitch_active_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX speaker_pitch_active_idx ON public.speaker_applications USING btree (status, created_at DESC) WHERE (deleted_at IS NULL);


--
-- Name: speaker_pitch_dedupe_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX speaker_pitch_dedupe_idx ON public.speaker_applications USING btree (dedupe_key);


--
-- Name: speaker_pitch_mobile_dedupe_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX speaker_pitch_mobile_dedupe_idx ON public.speaker_applications USING btree (mobile_dedupe_key);


--
-- Name: speaker_receipt_pending_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX speaker_receipt_pending_idx ON public.speaker_applications USING btree (id) WHERE (thank_you_status = 'pending'::text);


--
-- Name: speakers_name_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX speakers_name_unique ON public.speakers USING btree (lower(btrim(name)));


--
-- Name: students_email_normalized_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX students_email_normalized_idx ON public.students USING btree (lower(TRIM(BOTH FROM email)));


--
-- Name: tips_single_tip_of_week; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX tips_single_tip_of_week ON public.tips USING btree (is_tip_of_week) WHERE is_tip_of_week;


--
-- Name: attendance_audit attendance_audit_admin_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_audit
    ADD CONSTRAINT attendance_audit_admin_id_fkey FOREIGN KEY (admin_id) REFERENCES public.admins(id);


--
-- Name: attendance_audit attendance_audit_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_audit
    ADD CONSTRAINT attendance_audit_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id);


--
-- Name: attendance_overrides attendance_overrides_registration_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_overrides
    ADD CONSTRAINT attendance_overrides_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES public.episode_registrations(id) ON DELETE CASCADE;


--
-- Name: attendance_overrides attendance_overrides_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_overrides
    ADD CONSTRAINT attendance_overrides_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.admins(id);


--
-- Name: attendance_participants attendance_participants_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_participants
    ADD CONSTRAINT attendance_participants_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id);


--
-- Name: attendance_participants attendance_participants_registration_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_participants
    ADD CONSTRAINT attendance_participants_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES public.episode_registrations(id) ON DELETE SET NULL;


--
-- Name: attendance_participants attendance_participants_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_participants
    ADD CONSTRAINT attendance_participants_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.admins(id);


--
-- Name: attendance_syncs attendance_syncs_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_syncs
    ADD CONSTRAINT attendance_syncs_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id);


--
-- Name: attendance_syncs attendance_syncs_synced_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_syncs
    ADD CONSTRAINT attendance_syncs_synced_by_fkey FOREIGN KEY (synced_by) REFERENCES public.admins(id);


--
-- Name: attendance_tasks attendance_tasks_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attendance_tasks
    ADD CONSTRAINT attendance_tasks_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id);


--
-- Name: episode_registrations episode_registrations_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_registrations
    ADD CONSTRAINT episode_registrations_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id);


--
-- Name: episode_registrations episode_registrations_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_registrations
    ADD CONSTRAINT episode_registrations_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id);


--
-- Name: episode_speakers episode_speakers_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_speakers
    ADD CONSTRAINT episode_speakers_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id) ON DELETE CASCADE;


--
-- Name: episode_speakers episode_speakers_speaker_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_speakers
    ADD CONSTRAINT episode_speakers_speaker_id_fkey FOREIGN KEY (speaker_id) REFERENCES public.speakers(id) ON DELETE RESTRICT;


--
-- Name: episode_trash episode_trash_deleted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_trash
    ADD CONSTRAINT episode_trash_deleted_by_fkey FOREIGN KEY (deleted_by) REFERENCES public.admins(id);


--
-- Name: episode_trash episode_trash_restored_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.episode_trash
    ADD CONSTRAINT episode_trash_restored_by_fkey FOREIGN KEY (restored_by) REFERENCES public.admins(id);


--
-- Name: hall_of_fame hall_of_fame_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hall_of_fame
    ADD CONSTRAINT hall_of_fame_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id) ON DELETE CASCADE;


--
-- Name: invite_batches invite_batches_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_batches
    ADD CONSTRAINT invite_batches_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.invite_campaigns(id) ON DELETE CASCADE;


--
-- Name: invite_campaigns invite_campaigns_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_campaigns
    ADD CONSTRAINT invite_campaigns_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.admins(id);


--
-- Name: invite_campaigns invite_campaigns_deleted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_campaigns
    ADD CONSTRAINT invite_campaigns_deleted_by_fkey FOREIGN KEY (deleted_by) REFERENCES public.admins(id);


--
-- Name: invite_campaigns invite_campaigns_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_campaigns
    ADD CONSTRAINT invite_campaigns_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id);


--
-- Name: invite_delivery_imports invite_delivery_imports_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_delivery_imports
    ADD CONSTRAINT invite_delivery_imports_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.invite_campaigns(id);


--
-- Name: invite_delivery_imports invite_delivery_imports_imported_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_delivery_imports
    ADD CONSTRAINT invite_delivery_imports_imported_by_fkey FOREIGN KEY (imported_by) REFERENCES public.admins(id);


--
-- Name: invite_recipients invite_recipients_batch_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_recipients
    ADD CONSTRAINT invite_recipients_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.invite_batches(id);


--
-- Name: invite_recipients invite_recipients_campaign_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invite_recipients
    ADD CONSTRAINT invite_recipients_campaign_id_fkey FOREIGN KEY (campaign_id) REFERENCES public.invite_campaigns(id) ON DELETE CASCADE;


--
-- Name: lounge_codes lounge_codes_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lounge_codes
    ADD CONSTRAINT lounge_codes_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: tips tips_episode_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tips
    ADD CONSTRAINT tips_episode_id_fkey FOREIGN KEY (episode_id) REFERENCES public.episodes(id) ON DELETE SET NULL;


--
-- Name: tips tips_speaker_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tips
    ADD CONSTRAINT tips_speaker_id_fkey FOREIGN KEY (speaker_id) REFERENCES public.speakers(id) ON DELETE SET NULL;


--
-- Name: zoom_registration_jobs zoom_registration_jobs_registration_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.zoom_registration_jobs
    ADD CONSTRAINT zoom_registration_jobs_registration_id_fkey FOREIGN KEY (registration_id) REFERENCES public.episode_registrations(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict knSfdOGQTv5tL6AEFe2ijZgUV7RUmrASXrv55kNS2IQvntthLObWct9Vv8AQpiX

