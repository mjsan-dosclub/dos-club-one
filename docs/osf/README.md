# OSF data and admin reuse (DC-030, DC-033)
`neon-schema.json` is the owner's export of the OSF database in Neon: table, column, type, nullable and an approximate row count (-1 = never analysed). It holds no data.

| Table | Rows (approx) | Used by (One module) |
|---|---|---|
| episodes (28 columns) | 17 | Events: create, edit, past events |
| episode_registrations | 1,184 | Roster, attendance matching |
| students | 904 | Attendee contacts, student activity |
| registrations | 384 | older flat registrations (legacy) |
| episode_speakers, speakers | n/a | Speakers |
| speaker_applications | n/a | Speaker pitches |
| zoom_registration_jobs | 105 | Zoom personal join links |
| attendance_participants / syncs / tasks / audit / overrides | 1,166 / 15 / 1 / 421 / n/a | Attendance |
| invite_campaigns / batches / recipients / suppressions / sent_history / delivery_imports | 1 / 1 / 1 / 2 / n/a / n/a | Campaigns |
| hall_of_fame, tips | n/a | Hall of fame, Tips |
| push_subscriptions / push_notification_history / mobile_devices | 29 / 14 / n/a | Push notifications |
| site_settings, domains | n/a | Site settings, Domains |
| episode_trash | n/a | Trash |
| lounge_codes | n/a | Lounge (to confirm) |
| admins, admin_login_attempts | 1 / n/a | replaced by One's admin sign-in (Super Admin, College admin) |

Real student data (names, emails, WhatsApp numbers) is never committed to the repository. The copy into the common database is run by the owner.
