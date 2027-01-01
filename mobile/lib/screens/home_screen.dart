import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/icons.dart';
import '../core/links.dart';
import '../core/tokens.dart';
import '../core/unsaved.dart';
import '../core/widgets.dart';
import '../home/home_controller.dart';
import '../home/home_models.dart';
import 'certificates_screen.dart';
import 'event_detail_screen.dart';
import 'events_screen.dart';
import 'loading_screen.dart';
import 'more_screen.dart';
import 'billing_screen.dart';
import 'community_screen.dart';
import '../notifications/notifications_controller.dart';
import 'notifications_screen.dart';
import 'appearance_screen.dart';
import 'hackathons_screen.dart';
import 'skills_screen.dart';
import 'passport_screen.dart';
import 'renewal_screen.dart';
import 'profile_screen.dart';
import 'settings_screen.dart';

/// Signed-in shell: the screen of the chosen tab and the bottom bar (board M08 and the bars on the other main boards).
/// Home and Events (M09, M10) are built so far; the other tabs show their name until their boards are built.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});
  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

const _tabs = [
  ('Home', OneIconShape.home),
  ('Events', OneIconShape.calendar),
  ('Skills', OneIconShape.bars),
  ('Hackathons', OneIconShape.code),
  ('More', OneIconShape.dots),
];

class _HomeScreenState extends ConsumerState<HomeScreen> with WidgetsBindingObserver {
  int _tab = 0;
  bool _certs = false; // board M11 is open (the bar shows More, as on the board); Back returns to [_certsFrom]
  bool _billing = false; // board M29 is open (from More)
  bool _passport = false; // board M25 is open (from More)
  bool _community = false; // board M12 is open (from More)
  bool _notes = false; // board M13 is open (from More or the bell)
  bool _renew = false; // boards M26 to M28 are open (from Billing or Passport)
  bool _profile = false; // board M30 is open (from More)
  bool _appearance = false; // board M37, opened from Settings (M32 stays under it)
  bool _settings = false; // board M32 is open (opened from More; the bar shows More)
  int _certsFrom = 0;
  String? _hackId; // the open hackathon on the Hackathons tab (board M20)
  int? _eventId; // the open session on the Events tab (board M10); the bottom bar stays

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  // Coming back to the app: the join button and the week may have changed.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) ref.invalidate(notificationsProvider);
    if (state == AppLifecycleState.resumed && _tab == 0) ref.read(homeProvider.notifier).refresh();
  }

  void _openCerts() => setState(() {
        _certsFrom = _tab;
        _certs = true;
      });

  void _goHome() => setState(() {
        _tab = 0;
        _eventId = null;
        _hackId = null;
        _certs = false;
        _appearance = false;
        _settings = false;
        _profile = false;
        _billing = false;
        _passport = false;
        _community = false;
        _renew = false;
        _notes = false;
      });

  void _back() => setState(() {
        if (_notes) {
          _notes = false;
        } else if (_renew) {
          _renew = false;
        } else if (_community) {
          _community = false;
        } else if (_passport) {
          _passport = false;
        } else if (_billing) {
          _billing = false;
        } else if (_profile) {
          _profile = false;
        } else if (_appearance) {
          _appearance = false;
        } else if (_settings) {
          _settings = false;
        } else if (_certs) {
          _certs = false;
          _tab = _certsFrom;
        } else if (_eventId != null || _hackId != null) {
          _eventId = null;
          _hackId = null;
        } else {
          _tab = 0;
        }
      });

  @override
  Widget build(BuildContext context) {
    ref.listen(bellTapProvider, (_, _) async {
      if (await okToLeave(context, ref.read(unsavedProvider)) && mounted) setState(() => _notes = true);
    });
    final c = OneColors.of(context);
    final shown = _certs || _settings || _profile || _billing || _passport || _community || _renew || _notes ? _tabs.length - 1 : _tab; // M11 shows More selected
    return PopScope(
      canPop: _tab == 0 && _eventId == null && _hackId == null && !_appearance && !_certs && !_settings && !_profile && !_billing && !_passport && !_community && !_renew && !_notes,
      onPopInvokedWithResult: (didPop, _) async {
        if (!didPop && await okToLeave(context, ref.read(unsavedProvider)) && mounted) _back();
      },
      child: Scaffold(
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          Expanded(
            child: _notes
                ? NotificationsScreen(onBack: _back)
                : _renew
                ? RenewalScreen(onBack: _back, onHome: _goHome)
                : _community
                ? CommunityScreen(onBack: _back)
                : _passport
                ? PassportScreen(onBack: _back, onRenew: () => setState(() => _renew = true))
                : _billing
                ? BillingScreen(onBack: _back, onRenew: () => setState(() => _renew = true))
                : _profile
                ? ProfileScreen(onBack: _back)
                : _settings
                ? (_appearance ? AppearanceScreen(onBack: _back) : SettingsScreen(onBack: _back, onAppearance: () => setState(() => _appearance = true)))
                : _certs
                ? CertificatesScreen(onBack: _back)
                : switch (_tab) {
                    0 => _HomeTab(onCertificates: _openCerts, onSkills: () => setState(() => _tab = 2), onHackathons: () => setState(() => _tab = 3)),
                    1 => _eventId == null ? EventsTab(onOpen: (id) => setState(() => _eventId = id)) : EventDetailScreen(id: _eventId!, onBack: _back, onCertificates: _openCerts),
                    2 => SkillsTab(onOpenSession: (id) => setState(() {
                          _tab = 1;
                          _eventId = id;
                        })),
                    3 => _hackId == null ? HackathonsTab(onOpen: (id) => setState(() => _hackId = id)) : HackathonDetailScreen(id: _hackId!, onBack: _back),
                    4 => MoreTab(onCertificates: _openCerts, onSettings: () => setState(() => _settings = true), onProfile: () => setState(() => _profile = true), onBilling: () => setState(() => _billing = true), onPassport: () => setState(() => _passport = true), onCommunity: () => setState(() => _community = true), onNotifications: () => setState(() => _notes = true)),
                    _ => _SoonTab(_tabs[_tab].$1),
                  },
          ),
          Container(
            decoration: BoxDecoration(color: c.card, border: Border(top: BorderSide(color: c.border))),
            child: SafeArea(
              top: false,
              child: Row(children: [
                for (var i = 0; i < _tabs.length; i++)
                  Expanded(
                    child: Semantics(
                      button: true,
                      selected: i == shown,
                      label: _tabs[i].$1,
                      excludeSemantics: true,
                      child: InkWell(
                        onTap: () async {
                          if (i != shown && !await okToLeave(context, ref.read(unsavedProvider))) return;
                          if (!mounted) return;
                          setState(() {
                          _tab = i;
                          _eventId = null;
                          _hackId = null;
                          _certs = false;
                          _appearance = false;
                          _settings = false;
                          _profile = false;
                          _billing = false;
                          _passport = false;
                          _community = false;
                          _renew = false;
                          _notes = false;
                          });
                        },
                        child: ConstrainedBox(
                          constraints: const BoxConstraints(minHeight: 44),
                          child: Padding(
                            padding: const EdgeInsets.only(top: 8, bottom: 10),
                            child: Column(mainAxisSize: MainAxisSize.min, children: [
                              OneIcon(_tabs[i].$2, size: 22, color: i == shown ? c.green : c.muted),
                              const SizedBox(height: 3),
                              Text(_tabs[i].$1, style: TextStyle(fontSize: 11, fontWeight: i == shown ? FontWeight.w600 : FontWeight.w500, color: i == shown ? c.green : c.muted)),
                            ]),
                          ),
                        ),
                      ),
                    ),
                  ),
              ]),
            ),
          ),
        ]),
      ),
      ),
    );
  }
}

/// The other four tabs until their boards are built.
class _SoonTab extends StatelessWidget {
  const _SoonTab(this.name);
  final String name;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.all(pagePadding),
        child: Align(alignment: Alignment.topLeft, child: Text(name, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52))),
      );
}

class _HomeTab extends ConsumerWidget {
  const _HomeTab({required this.onCertificates, required this.onSkills, required this.onHackathons});
  final VoidCallback onCertificates, onSkills, onHackathons;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final home = ref.watch(homeProvider);
    final data = home.value;
    if (data == null) {
      return home.hasError ? LoadingScreen(offline: true, onRetry: ref.read(homeProvider.notifier).refresh) : const LoadingScreen();
    }
    return Column(children: [
      Container(
        height: 56,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        decoration: BoxDecoration(color: c.card, border: Border(bottom: BorderSide(color: c.border))),
        child: Row(children: [
          const BrandLogo(height: 37),
          const Spacer(),
          const OneBell(),
        ]),
      ),
      Expanded(
        child: RefreshIndicator(
          onRefresh: ref.read(homeProvider.notifier).refresh,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(pagePadding),
            child: _HomeBody(data, onCertificates: onCertificates, onSkills: onSkills, onHackathons: onHackathons),
          ),
        ),
      ),
    ]);
  }
}

class _HomeBody extends ConsumerWidget {
  const _HomeBody(this.d, {required this.onCertificates, required this.onSkills, required this.onHackathons});
  final HomeData d;
  final VoidCallback onCertificates, onSkills, onHackathons;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final first = d.name.split(' ').first;
    final n = d.next;
    final grace = d.chapter.graceDaysLeft;

    Widget row(OneIconShape icon, String title, String sub, Widget? pill, {VoidCallback? onTap}) => InkWell(
          onTap: onTap,
          child: Container(
          constraints: const BoxConstraints(minHeight: 44),
          padding: const EdgeInsets.symmetric(vertical: 13),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
          child: Row(children: [
            Container(width: 38, height: 38, decoration: BoxDecoration(color: c.greenWash, borderRadius: BorderRadius.circular(12)), child: Center(child: OneIcon(icon, size: 20, color: c.green))),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                Text(sub, style: TextStyle(fontSize: 12.5, color: c.muted)),
              ]),
            ),
            ?pill,
          ]),
        ));

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text('Hello, $first', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
      const SizedBox(height: 4),
      Text('Here is your week.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
      const SizedBox(height: pageGap),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            grace == null ? const OnePill('Active', tone: PillTone.green) : OnePill('Grace: $grace ${grace == 1 ? 'day' : 'days'}', tone: PillTone.amber),
            Text('Week ${d.chapter.week} of 52', style: TextStyle(fontSize: 12, color: c.muted)),
          ]),
          const SizedBox(height: 10),
          Text(d.chapter.name, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
          Text(d.chapter.validUntil == null ? 'Open to every student' : 'Valid until ${dayLabel(d.chapter.validUntil!)}', style: TextStyle(fontSize: 13, color: c.muted)),
        ]),
      ),
      const SizedBox(height: pageGap),
      OneCard(
        padding: 18,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Next session'),
          if (n == null) ...[
            const SizedBox(height: 6),
            Text('No session is scheduled yet. New Friday sessions appear here.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
          ] else ...[
            const SizedBox(height: 6),
            Text('EP ${n.episode ?? '–'} · ${n.title ?? 'Untitled'}', style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w600, height: 1.25)),
            Padding(
              padding: const EdgeInsets.only(top: 4, bottom: 10),
              child: Text(_when(n), style: TextStyle(fontSize: 13.5, color: c.muted)),
            ),
            ..._join(context, ref, n),
          ],
        ]),
      ),
      if (n != null && n.registered && n.join != JoinState.over) ...[
        const SizedBox(height: pageGap),
        const InfoBanner(title: 'Your join link is personal', body: 'Do not forward it. A second person using your link is flagged and removed from the call.'),
      ],
      const SizedBox(height: pageGap),
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: oneCardShadow),
        child: Column(children: [
          row(OneIconShape.certificate, 'Certificates', d.certificatesReady == 0 ? 'None yet' : '${d.certificatesReady} ready to download', d.certificatesReady == 0 ? null : OnePill('${d.certificatesReady} new'), onTap: onCertificates),
          row(OneIconShape.bars, 'Skills', 'Map your skills to roles', const OnePill('New'), onTap: onSkills),
          row(OneIconShape.code, 'Hackathons', 'Picked for your interests', const OnePill('Aha picks', tone: PillTone.blue), onTap: onHackathons),
        ]),
      ),
      const SizedBox(height: pageGap),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Recent sessions'),
          if (d.recent.isEmpty)
            Padding(padding: const EdgeInsets.only(top: 10), child: Text('Sessions you attend will appear here.', style: TextStyle(fontSize: 14, color: c.muted)))
          else
            for (final r in d.recent)
              Container(
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
                child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                  Text('EP ${r.episode ?? '–'} · ${dayShort(r.date)}', style: TextStyle(fontSize: 14, color: c.muted)),
                  _statusPill(r.status),
                ]),
              ),
        ]),
      ),
    ]);
  }

  String _when(NextSession n) {
    final at = n.startsAt;
    if (at == null) return '';
    final mode = n.mode == null || n.mode!.isEmpty ? '' : (n.mode == 'Online' ? ' · Zoom' : ' · ${n.mode}');
    return '${dayLong(at)} · ${istTime(at)} IST$mode';
  }

  List<Widget> _join(BuildContext context, WidgetRef ref, NextSession n) {
    final c = OneColors.of(context);
    if (n.join == JoinState.over) return const [];
    if (!n.registered) {
      // The board shows only the registered state. Registering comes with the Events screens (OQ-264).
      return [if (!n.canRegister) Text('Registration for this session is closed.', style: TextStyle(fontSize: 13.5, color: c.muted))];
    }
    final String note;
    if (n.join == JoinState.before) {
      note = n.joinOpensAt == null ? '' : 'Join opens ${istTime(n.joinOpensAt!)}';
    } else {
      note = n.joinUrl != null ? 'Opens in Zoom' : 'Your Zoom link is being prepared. Please check again in a few minutes.';
    }
    final canJoin = n.join == JoinState.open && n.joinUrl != null;
    return [
      Padding(
        padding: const EdgeInsets.only(bottom: 14),
        child: Row(children: [
          const OnePill('Registered', tone: PillTone.green),
          const SizedBox(width: 8),
          Flexible(child: Text(note, style: TextStyle(fontSize: 12.5, color: c.muted))),
        ]),
      ),
      OneButton('Join session', kind: OneButtonKind.primary, onPressed: canJoin ? () => ref.read(linkOpenerProvider)(Uri.parse(n.joinUrl!)) : null),
      Padding(padding: const EdgeInsets.only(top: 8), child: Center(child: Text('Opens 15 minutes before', style: TextStyle(fontSize: 12.5, color: c.muted)))),
    ];
  }

  Widget _statusPill(String s) => switch (s) {
        'present' => const OnePill('Present', tone: PillTone.green),
        'partial' => const OnePill('Partial', tone: PillTone.amber),
        'registered' => const OnePill('Registered', tone: PillTone.blue),
        'absent' => const OnePill('Absent'),
        _ => const OnePill('Pending'),
      };
}
