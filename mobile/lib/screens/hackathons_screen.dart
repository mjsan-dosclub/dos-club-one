import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/failure_banner.dart';
import '../core/format.dart';
import '../core/icons.dart';
import '../core/links.dart';
import '../core/theme.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../hackathons/hackathons_controller.dart';
import '../hackathons/hackathons_models.dart';
import '../hackathons/zing_controller.dart';
import '../skills/tools_models.dart' show ItemFailure;
import 'loading_screen.dart';
import '../core/tab_memory.dart';
import '../core/unsaved.dart';
import 'zing_panes.dart';

const _hackSub = 'We find the hackathons and the people.';

/// Boards M18 and M24 (Hackathons, Aha picks). Read only: saving, interests, team match, alerts and the Zing profile open the website (DC-301).
class HackathonsTab extends ConsumerStatefulWidget {
  const HackathonsTab({super.key, required this.onOpen});
  final void Function(String id) onOpen;

  @override
  ConsumerState<HackathonsTab> createState() => _HackathonsTabState();
}

class _HackathonsTabState extends ConsumerState<HackathonsTab> {
  late int _pane = ref.read(tabMemoryProvider)['hackathons'] ?? 0;
  bool _openInterests = false;

  /// Move to another tab; unsaved profile changes are asked about first (DC-376).
  Future<void> _go(int pane, {bool interests = false}) async {
    if (pane == _pane || !await okToLeave(context, ref.read(unsavedProvider)) || !mounted) return;
    setState(() {
      _pane = pane;
      _openInterests = interests;
    });
  }
  bool _requests = false;
  final Map<String, bool> _saving = {}; // the bookmark shows the new state while it is being saved
  String? _saveMessage;
  ItemFailure _saveFailure = ItemFailure.none;

  /// Save or unsave a pick from its bookmark (DC-330). A failure puts the bookmark back and says why.
  Future<void> _toggleSave(String id, bool on) async {
    setState(() {
      _saving[id] = on;
      _saveMessage = null;
      _saveFailure = ItemFailure.none;
    });
    final r = await ref.read(hackathonsProvider.notifier).setSaved(id, on);
    if (!mounted) return;
    setState(() {
      _saving.remove(id);
      if (!r.ok) {
        _saveMessage = r.message;
        _saveFailure = r.failure == ItemFailure.none ? ItemFailure.unreachable : r.failure;
      }
    });
  }

  static const _subs = ['We find the hackathons and the people.', 'We find the hackathons and the people.', 'We tell you about new ones that fit, never too often.', 'We find the hackathons and the people.'];

  Widget _shell(OneColors c, Widget pane) => Column(children: [
        Container(
          height: 56,
          padding: const EdgeInsets.symmetric(horizontal: 16),
          decoration: BoxDecoration(color: c.card, border: Border(bottom: BorderSide(color: c.border))),
          child: const Row(children: [BrandLogo(height: 37), Spacer(), OneBell()]),
        ),
        TabHeader(title: 'Hackathons', tabs: ZingPills(pane: _pane, onPick: _go)),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(teamProvider);
              ref.invalidate(savedProvider);
              ref.invalidate(zingProfileProvider);
              ref.invalidate(connectProvider);
            },
            child: SingleChildScrollView(
              key: ValueKey(_pane), // each tab starts at its top
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(pagePadding, 4, pagePadding, pagePadding),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(_subs[_pane], style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
                const SizedBox(height: pageGap),
                pane,
              ]),
            ),
          ),
        ),
      ]);

  @override
  Widget build(BuildContext context) {
    ref.read(tabMemoryProvider)['hackathons'] = _pane;
    final c = OneColors.of(context);
    if (_requests) {
      return ConnectScreen(
        onBack: () => setState(() => _requests = false),
        onPane: (i) => setState(() {
          _requests = false;
          _pane = i;
        }),
      );
    }
    if (_pane == 1) return _shell(c, TeamPane(onProfile: () => setState(() => _pane = 3), onPicks: () => setState(() => _pane = 0), onRequests: () => setState(() => _requests = true)));
    if (_pane == 2) return _shell(c, SavedPane(onPicks: () => setState(() => _pane = 0)));
    if (_pane == 3) return _shell(c, ProfilePane(openInterests: _openInterests));
    final data = ref.watch(hackathonsProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? _StateCard(label: 'Could not load', title: 'We could not load your picks', danger: true, body: 'Nothing was lost. Your interests are safe.', button: 'Try again', primary: true, onTap: ref.read(hackathonsProvider.notifier).refresh) : const _Skeleton();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(hackathonsProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(pagePadding, 4, pagePadding, pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(_hackSub, style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
            const SizedBox(height: pageGap),
            OneCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const MonoLabel('Your interests'),
                if (d.interests.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Wrap(spacing: 6, runSpacing: 6, children: [for (final i in d.interests) OnePill('✓ $i', tone: PillTone.green)]),
                  ),
                Row(mainAxisAlignment: d.interests.isEmpty ? MainAxisAlignment.start : MainAxisAlignment.spaceBetween, children: [
                  if (d.interests.isNotEmpty) Text('Suggestions on', style: TextStyle(fontSize: 13, color: c.muted)),
                  GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => _go(3, interests: true),
                    child: Padding(padding: EdgeInsets.only(top: d.interests.isEmpty ? 8 : 0), child: Text(d.interests.isEmpty ? 'Choose interests' : 'Edit interests', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue))),
                  ),
                ]),
              ]),
            ),
            const SizedBox(height: 6),
            const Padding(padding: EdgeInsets.only(top: 6), child: Text('Aha picks', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600))),
            Text('The ones that make you say: this is what I was looking for.', style: TextStyle(fontSize: 13, height: 1.5, color: c.muted)),
            const SizedBox(height: pageGap),
            if (d.interests.isEmpty) ...[
              _StateCard(label: 'No interests yet', title: 'Tell us what lights you up', body: 'Pick a few interests and we will find hackathons made for you.', button: 'Choose interests', primary: true, onTap: () => _go(3, interests: true)),
              const SizedBox(height: pageGap),
            ] else if (d.picks.isEmpty) ...[
              _StateCard(label: 'No match right now', title: 'Nothing fits this week', body: 'We will push you the moment a new hackathon matches. Add more interests to see more.', button: 'Edit interests', primary: false, onTap: () => _go(3, interests: true)),
              const SizedBox(height: pageGap),
            ] else ...[
              if (failureBanner(_saveFailure, message: _saveMessage, what: 'Not saved', done: 'changed') != null) ...[failureBanner(_saveFailure, message: _saveMessage, what: 'Not saved', done: 'changed')!, const SizedBox(height: pageGap)],
              for (final p in d.picks) ...[
                _Tile(p, saved: _saving[p.id] ?? p.saved, onOpen: () => widget.onOpen(p.id), onSave: _saving.containsKey(p.id) ? () {} : () => _toggleSave(p.id, !(_saving[p.id] ?? p.saved))),
                const SizedBox(height: pageGap),
              ],
            ],
            OneCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const MonoLabel('Your first hackathon, in three small steps'),
                Padding(padding: const EdgeInsets.only(top: 4, bottom: 8), child: Text('No pressure. Most people join with a team they met here.', style: TextStyle(fontSize: 13, color: c.muted))),
                const _Step('STEP 1', 'Save one that excites you', 'Tap the bookmark on any card.'),
                const _Step('STEP 2', 'Meet your team', 'Send a request to up to three matches.'),
                const _Step('STEP 3', 'Practise your pitch', 'Rehearse with the Co-Pilot, then register.'),
              ]),
            ),
            const SizedBox(height: pageGap),
            OneCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('People who complement you', style: TextStyle(fontWeight: FontWeight.w600)),
                Padding(padding: const EdgeInsets.only(top: 2, bottom: 10), child: Text('See how many members match this event. Names stay hidden until they accept.', style: TextStyle(fontSize: 13, color: c.muted))),
                OneButton('Open team match', onPressed: () => setState(() => _pane = 1)),
              ]),
            ),
          ]),
        ),
      );
    }
    return Column(children: [
      Container(
        height: 56,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        decoration: BoxDecoration(color: c.card, border: Border(bottom: BorderSide(color: c.border))),
        child: const Row(children: [BrandLogo(height: 37), Spacer(), OneBell()]),
      ),
      TabHeader(title: 'Hackathons', tabs: ZingPills(pane: _pane, onPick: _go)),
      Expanded(child: body),
    ]);
  }
}

class _Step extends StatelessWidget {
  const _Step(this.n, this.t, this.d);
  final String n, t, d;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(n, style: TextStyle(fontFamily: appFont, fontSize: 10.5, color: c.green)),
        Text(t, style: const TextStyle(fontWeight: FontWeight.w600)),
        Text(d, style: TextStyle(fontSize: 13, color: c.muted)),
      ]),
    );
  }
}

PillTone _regTone(String s) => s == 'OPEN' ? PillTone.green : PillTone.blue;

class _Tile extends StatelessWidget {
  const _Tile(this.p, {required this.saved, required this.onOpen, required this.onSave});
  final bool saved;
  final HackCard p;
  final VoidCallback onOpen, onSave;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return OneCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(p.title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
              Text(p.organizer, style: TextStyle(fontSize: 13, color: c.muted)),
            ]),
          ),
          Semantics(
            button: true,
            label: saved ? 'Saved' : 'Save',
            child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: onSave, child: OneIcon(OneIconShape.bookmark, size: 22, color: saved ? c.green : c.muted)),
          ),
        ]),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 10),
          child: Wrap(spacing: 6, runSpacing: 6, children: [OnePill(p.formatLabel, tone: PillTone.neutral), OnePill(p.regLabel, tone: _regTone(p.regStatus)), if (p.beginner) const OnePill('Beginner-friendly', tone: PillTone.green)]),
        ),
        if (p.reasons.isNotEmpty) ...[
          const MonoLabel('Why it fits you'),
          for (final r in p.reasons) _Why(r, top: 6),
        ],
        const SizedBox(height: 12),
        OneButton('View and plan', kind: OneButtonKind.primary, onPressed: onOpen),
      ]),
    );
  }
}

class _Why extends StatelessWidget {
  const _Why(this.text, {required this.top});
  final String text;
  final double top;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Padding(
      padding: EdgeInsets.only(top: top),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('✓', style: TextStyle(fontSize: 13.5, height: 1.45, color: c.green)),
        const SizedBox(width: 8),
        Expanded(child: Text(text, style: const TextStyle(fontSize: 13.5, height: 1.45))),
      ]),
    );
  }
}

/// Board M24 empty, error, closed and not-found cards.
class _StateCard extends StatelessWidget {
  const _StateCard({required this.label, required this.title, required this.body, this.button, this.primary = false, this.danger = false, this.onTap});
  final String label, title, body;
  final String? button;
  final bool primary, danger;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final card = OneCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(label),
        Padding(padding: const EdgeInsets.only(top: 6), child: Text(title, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: danger ? c.red : c.ink))),
        Padding(padding: const EdgeInsets.only(top: 2), child: Text(body, style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
        if (button != null) ...[const SizedBox(height: 12), OneButton(button!, kind: primary ? OneButtonKind.primary : OneButtonKind.secondary, onPressed: onTap)],
      ]),
    );
    return danger ? Padding(padding: const EdgeInsets.all(pagePadding), child: card) : card;
  }
}

/// Board M24 loading card.
class _Skeleton extends StatelessWidget {
  const _Skeleton();
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Padding(
      padding: const EdgeInsets.all(pagePadding),
      child: Align(
        alignment: Alignment.topCenter,
        child: OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const MonoLabel('Loading'),
            for (final w in const [0.7, 0.45, 0.6, 0.35])
              Padding(padding: const EdgeInsets.only(top: 12), child: FractionallySizedBox(widthFactor: w, child: Container(height: 14, decoration: BoxDecoration(color: c.track, borderRadius: BorderRadius.circular(8))))),
          ]),
        ),
      ),
    );
  }
}

/// Board M20 (Hackathon detail) and the M24 closed and not-found states.
class HackathonDetailScreen extends ConsumerWidget {
  const HackathonDetailScreen({super.key, required this.id, required this.onBack});
  final String id;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detail = ref.watch(hackathonDetailProvider(id));
    final Widget body;
    if (detail.hasError && !detail.hasValue) {
      body = LoadingScreen(offline: true, onRetry: () async => ref.invalidate(hackathonDetailProvider(id)));
    } else if (!detail.hasValue) {
      body = const _Skeleton();
    } else if (detail.value == null) {
      body = Padding(padding: const EdgeInsets.all(pagePadding), child: _StateCard(label: 'Not found', title: 'This hackathon is no longer listed', body: 'It may have been removed by the club team.', button: 'Back to Find your zing', onTap: onBack));
    } else {
      body = RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(hackathonDetailProvider(id));
          try {
            await ref.read(hackathonDetailProvider(id).future);
          } on Object {
            // a failed refresh keeps what is on screen
          }
        },
        child: SingleChildScrollView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(pagePadding), child: _DetailBody(detail.value!, onBack: onBack)),
      );
    }
    return Column(children: [
      OneTopBar(title: 'Hackathon', onBack: onBack, trailing: const OneBell()),
      Expanded(child: body),
    ]);
  }
}

class _DetailBody extends ConsumerWidget {
  const _DetailBody(this.d, {required this.onBack});
  final HackDetail d;
  final VoidCallback onBack;
  static const _modes = [
    ('Brainstorm ideas', 'Beginner-friendly ideas', OneIconShape.star),
    ('Architecture and spec', 'Turn an idea into a plan', OneIconShape.gear),
    ('Pitch practice', 'Rehearse and get feedback', OneIconShape.person),
    ('Sprint planner', 'Split the hours across your team', OneIconShape.calendar),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final k = d.card;
    void open(String url) => ref.read(linkOpenerProvider)(Uri.parse(url));
    Widget fact(String l, String v) => Container(
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(l, style: TextStyle(fontSize: 14, color: c.muted)),
            const SizedBox(width: 12),
            Flexible(child: Text(v, textAlign: TextAlign.right, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
          ]),
        );
    const gap = SizedBox(height: pageGap);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      GestureDetector(behavior: HitTestBehavior.opaque, onTap: onBack, child: Text('← Find your zing', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: c.blue))),
      gap,
      Text(k.title, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w600, letterSpacing: -0.48)),
      Text(k.organizer, style: TextStyle(fontSize: 13.5, color: c.muted)),
      Padding(
        padding: const EdgeInsets.only(top: 8),
        child: Wrap(spacing: 6, runSpacing: 6, children: [OnePill(k.formatLabel, tone: PillTone.neutral), OnePill(k.regLabel, tone: _regTone(k.regStatus)), if (k.beginner) const OnePill('Beginner-friendly', tone: PillTone.green)]),
      ),
      gap,
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
        decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: const [BoxShadow(color: Color(0x0D10222B), blurRadius: 24, offset: Offset(0, 8))]),
        child: Column(children: [
          fact('Starts', dayLabel(k.startsOn)),
          fact('Ends', dayLabel(k.endsOn)),
          fact('Registration deadline', k.regDeadline == null ? 'Not listed' : dayLabel(k.regDeadline!)),
          fact('Format', k.formatLabel),
          fact('Place', d.place),
          fact('Prize', d.prize),
        ]),
      ),
      if (d.description != null) ...[
        gap,
        OneCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('About this hackathon', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)), Padding(padding: const EdgeInsets.only(top: 4), child: Text(d.description!, style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)))])),
      ],
      if (d.rewards.isNotEmpty) ...[
        gap,
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Tracks and rewards', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
            for (final r in d.rewards)
              Padding(padding: const EdgeInsets.only(top: 6), child: Text.rich(TextSpan(style: const TextStyle(fontSize: 13.5, height: 1.5), children: [TextSpan(text: r.label, style: const TextStyle(fontWeight: FontWeight.w600)), if (r.details != null) TextSpan(text: ': ${r.details}')]))),
            Padding(padding: const EdgeInsets.only(top: 8), child: Text('Amounts are shown as announced, never converted.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
          ]),
        ),
      ],
      gap,
      Container(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
        decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: const [BoxShadow(color: Color(0x0D10222B), blurRadius: 24, offset: Offset(0, 8))]),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Plan it with the Co-Pilot', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
          Padding(padding: const EdgeInsets.only(top: 2, bottom: 6), child: Text("Uses this event's published tracks and rules. It will not invent rules that are not published.", style: TextStyle(fontSize: 13, color: c.muted))),
          for (var i = 0; i < _modes.length; i++)
            Container(
              constraints: const BoxConstraints(minHeight: 44),
              padding: const EdgeInsets.symmetric(vertical: 13),
              decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
              child: Row(children: [
                Container(width: 38, height: 38, decoration: BoxDecoration(color: c.greenWash, borderRadius: BorderRadius.circular(12)), child: Center(child: OneIcon(_modes[i].$3, size: 20, color: c.green))),
                const SizedBox(width: 14),
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(_modes[i].$1, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)), Text(_modes[i].$2, style: TextStyle(fontSize: 12.5, color: c.muted))])),
                OneIcon(OneIconShape.chevron, size: 22, color: c.muted),
              ]),
            ),
        ]),
      ),
      gap,
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Build your team for this event', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
          Padding(padding: const EdgeInsets.only(top: 2, bottom: 10), child: Text('Up to three suggested teammates, matched on skills and interests. Names stay hidden until they accept.', style: TextStyle(fontSize: 13, color: c.muted))),
          OneButton('Find teammates', kind: OneButtonKind.primary, onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (ctx) => _TeamForEvent(hackathonId: k.id, onBack: () => Navigator.of(ctx).pop())))),
        ]),
      ),
      gap,
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Why this fits you'),
          if (k.reasons.isEmpty)
            Padding(padding: const EdgeInsets.only(top: 8), child: Text('Add interests in your zing profile to see why.', style: TextStyle(fontSize: 13.5, color: c.muted)))
          else
            for (final r in k.reasons) _Why(r, top: 8),
          Padding(padding: const EdgeInsets.only(top: 8), child: Text('Based on your zing profile.', style: TextStyle(fontSize: 12.5, color: c.muted))),
        ]),
      ),
      gap,
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Next step'),
          const Padding(padding: EdgeInsets.symmetric(vertical: 4), child: Text('Register on the official page', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
          Padding(padding: const EdgeInsets.only(bottom: 10), child: Text('You register with the organizer. We remind you before the deadline.', style: TextStyle(fontSize: 13, color: c.muted))),
          OneButton('Open official page ↗', kind: OneButtonKind.primary, onPressed: () => open(d.officialUrl)),
          const SizedBox(height: 8),
          OneButton('Remind me before the deadline', onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (ctx) => _SavedForEvent(onBack: () => Navigator.of(ctx).pop())))),
        ]),
      ),
      gap,
      const InfoBanner(title: "Check the organizer's rules", body: 'Eligibility and deadlines can change. The official page always wins.', warn: true),
      if (d.ended) ...[
        gap,
        const _StateCard(label: 'Registration closed', title: 'Registration is closed', body: 'You can still read the plan and bookmark it for next year.'),
      ],
    ]);
  }
}

/// Saved and alerts, opened from a hackathon's page (DC-329): the shortlist and the deadline reminder switch, inside the app.
class _SavedForEvent extends StatelessWidget {
  const _SavedForEvent({required this.onBack});
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(
        child: Column(children: [
          OneTopBar(title: 'Saved and alerts', onBack: onBack),
          Expanded(child: SingleChildScrollView(padding: const EdgeInsets.all(pagePadding), child: SavedPane(onPicks: onBack))),
        ]),
      ),
    );
  }
}

/// Find teammates for one hackathon, opened from its page (DC-328): the Find your team pane for that event, inside the app.
class _TeamForEvent extends StatelessWidget {
  const _TeamForEvent({required this.hackathonId, required this.onBack});
  final String hackathonId;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(
        child: Column(children: [
          OneTopBar(title: 'Find teammates', onBack: onBack),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(pagePadding),
              child: TeamPane(
                initialHackathon: hackathonId,
                onProfile: onBack,
                onPicks: onBack,
                onRequests: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (ctx) => ConnectScreen(onBack: () => Navigator.of(ctx).pop(), onPane: (_) => Navigator.of(ctx).pop()))),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}
