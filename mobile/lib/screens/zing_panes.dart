import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/format.dart';
import '../core/icons.dart';
import '../core/links.dart';
import '../core/theme.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../hackathons/zing_controller.dart';
import '../hackathons/zing_models.dart';
import 'accomplishments_screen.dart';
import 'zing_profile_edit_screen.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;

/// Boards M19, M21, M22 and M23 (Hackathons: Find your team, Requests, Saved and alerts, Zing profile).
/// Read only (DC-304): sending, answering, saving, switching and editing open the website, which holds the one set of rules.

/// The chips of boards M19 and M23: mono 12.5, 8 by 12; a tick and green when chosen.
class ZingChip extends StatelessWidget {
  const ZingChip(this.text, {super.key, this.on = false, this.onTap});
  final String text;
  final bool on;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Semantics(
      button: onTap != null,
      selected: on,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(color: on ? c.greenWash : c.track, borderRadius: BorderRadius.circular(999)),
          child: Text(on ? '✓ $text' : text, style: TextStyle(fontFamily: appFont, fontSize: 12.5, fontWeight: FontWeight.w600, letterSpacing: 0, color: on ? c.green : c.muted)),
        ),
      ),
    );
  }
}

/// A muted label on the left, a 500 value on the right, a rule under it (boards M21, M22).
class ZingFact extends StatelessWidget {
  const ZingFact(this.label, this.value, {super.key});
  final String label, value;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10),
      decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Expanded(child: Text(label, style: TextStyle(fontSize: 14, color: c.muted))),
        const SizedBox(width: 12),
        Flexible(child: Text(value, textAlign: TextAlign.right, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
      ]),
    );
  }
}

class _Heading extends StatelessWidget {
  const _Heading(this.title, this.sub);
  final String title, sub;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        Text(sub, style: TextStyle(fontSize: 13, height: 1.5, color: c.muted)),
      ]),
    );
  }
}

/// A card with a title, a sub line and a body (the sections of board M19).
class _Section extends StatelessWidget {
  const _Section(this.title, this.sub, this.child);
  final String title, sub;
  final Widget child;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return OneCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        Padding(padding: const EdgeInsets.only(top: 2, bottom: 12), child: Text(sub, style: TextStyle(fontSize: 13, color: c.muted))),
        child,
      ]),
    );
  }
}

/// A card whose rows run edge to edge with a rule under each (boards M23 lists and switches, M22 limits).
class _RowsCard extends StatelessWidget {
  const _RowsCard({required this.children, this.vertical = 2});
  final List<Widget> children;
  final double vertical;
  @override
  Widget build(BuildContext context) => OneCard(padding: 0, child: Padding(padding: EdgeInsets.symmetric(horizontal: 16, vertical: vertical), child: Column(children: children)));
}

class _Msg extends StatelessWidget {
  const _Msg({required this.label, required this.title, required this.body, this.button, this.primary = false, this.danger = false, this.onTap});
  final String label, title, body;
  final String? button;
  final bool primary, danger;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return OneCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        MonoLabel(label),
        Padding(padding: const EdgeInsets.only(top: 6), child: Text(title, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: danger ? c.red : c.ink))),
        Padding(padding: const EdgeInsets.only(top: 2), child: Text(body, style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
        if (button != null) ...[const SizedBox(height: 12), OneButton(button!, kind: primary ? OneButtonKind.primary : OneButtonKind.secondary, onPressed: onTap)],
      ]),
    );
  }
}

class _Loading extends StatelessWidget {
  const _Loading();
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return OneCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const MonoLabel('Loading'),
        for (final w in const [0.7, 0.45, 0.6, 0.35]) Padding(padding: const EdgeInsets.only(top: 12), child: FractionallySizedBox(widthFactor: w, alignment: Alignment.centerLeft, child: Container(height: 14, decoration: BoxDecoration(color: c.track, borderRadius: BorderRadius.circular(8))))),
      ]),
    );
  }
}

/// Shows an AsyncValue with the boards' loading card and a "could not load" card with Try again.
Widget _async<T>(AsyncValue<T> v, VoidCallback retry, Widget Function(T) body) {
  final d = v.value;
  if (d != null) return body(d);
  if (v.hasError) return _Msg(label: 'Could not load', title: 'We could not load this', danger: true, body: 'Nothing was lost. Try again.', button: 'Try again', primary: true, onTap: retry);
  return const _Loading();
}

List<Widget> _gap(List<Widget> items) => [for (var i = 0; i < items.length; i++) ...[if (i > 0) const SizedBox(height: pageGap), items[i]]];

// ---------------------------------------------------------------- M21 Find your team

class TeamPane extends ConsumerStatefulWidget {
  const TeamPane({super.key, required this.onProfile, required this.onPicks, required this.onRequests, this.initialHackathon});
  final String? initialHackathon; // set when opened from a hackathon's page
  final VoidCallback onProfile, onPicks, onRequests;
  @override
  ConsumerState<TeamPane> createState() => _TeamPaneState();
}

class _TeamPaneState extends ConsumerState<TeamPane> {
  late String? _h = widget.initialHackathon;
  bool _changing = false;
  String? _sendingToken, _notice, _message;
  ItemFailure _failure = ItemFailure.none;

  /// Ask one suggested member (DC-328). The picks and the requests are read again after it is sent.
  Future<void> _request(String hackathonId, TeamPick p) async {
    setState(() {
      _sendingToken = p.token;
      _notice = null;
      _message = null;
      _failure = ItemFailure.none;
    });
    final token = await ref.read(sessionStoreProvider).read();
    final r = token == null ? const ItemSaveResult(ok: false, failure: ItemFailure.session) : await ref.read(apiProvider).sendTeamRequest(token, hackathonId: hackathonId, pickToken: p.token);
    if (!mounted) return;
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    if (r.ok) {
      ref.invalidate(teamProvider(_h));
      ref.invalidate(connectProvider);
    }
    setState(() {
      _sendingToken = null;
      if (r.ok) {
        _notice = 'Request sent. We will tell you when they reply.';
      } else {
        _message = r.message;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : r.failure;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return _async(ref.watch(teamProvider(_h)), () => ref.invalidate(teamProvider(_h)), (d) {
      final e = d.event;
      if (e == null) {
        return _Msg(label: 'No event yet', title: 'Pick a hackathon first', body: 'Save one that excites you, then come back to meet your team.', button: 'Find your zing', primary: true, onTap: widget.onPicks);
      }
      final limit = ref.watch(connectProvider).value?.limitReached ?? false;
      return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const MonoLabel('Looking for a team for'),
            Padding(padding: const EdgeInsets.only(top: 4), child: Text(e.title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600))),
            Text('${dayRange(e.startsOn, e.endsOn)}${e.online ? ' · Online' : ''}', style: TextStyle(fontSize: 13, color: c.muted)),
            if (!d.off || d.others.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(top: 10),
                child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                  if (!d.off) Text.rich(TextSpan(style: const TextStyle(fontSize: 13.5), children: [TextSpan(text: '${d.total} member${d.total == 1 ? '' : 's'}', style: const TextStyle(fontWeight: FontWeight.w700)), const TextSpan(text: ' match this event')])) else const SizedBox.shrink(),
                  if (d.others.isNotEmpty) GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => setState(() => _changing = !_changing), child: Text('Change event', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue))),
                ]),
              ),
            if (_changing)
              for (final o in d.others)
                GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => setState(() {
                    _h = o.id;
                    _changing = false;
                  }),
                  child: Padding(padding: const EdgeInsets.only(top: 10), child: Text(o.title, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue))),
                ),
          ]),
        ),
        const SizedBox(height: pageGap),
        if (_notice != null) ...[InfoBanner(title: 'Done', body: _notice!), const SizedBox(height: pageGap)],
        if (failureBanner(_failure, message: _message, what: 'Not sent', done: 'sent') != null) ...[failureBanner(_failure, message: _message, what: 'Not sent', done: 'sent')!, const SizedBox(height: pageGap)],
        if (d.off)
          _Msg(label: 'Matching is off', title: 'Team match is switched off', body: 'Turn it on in your zing profile and add your LinkedIn, GitHub and Discord. Nobody sees you while it is off.', button: 'Open zing profile', primary: true, onTap: widget.onProfile)
        else if (d.picks.isEmpty)
          _Msg(label: 'No match yet', title: 'No one matches this event yet', body: 'We will tell you the moment someone does. Add skills to widen your matches.', button: 'Edit skills', onTap: widget.onProfile)
        else ...[
          const _Heading('Your best matches', 'Up to three teammates, shown without names. Your request goes to them for a yes or no.'),
          const SizedBox(height: pageGap),
          for (final p in d.picks) ...[_PickCard(p, sending: _sendingToken == p.token, onRequest: () => _request(e.id, p)), const SizedBox(height: pageGap)],
        ],
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('How matching stays safe', style: TextStyle(fontWeight: FontWeight.w600)),
            for (final t in const ['No search, no browsing, no list of members. Only the AI suggests.', 'Name and college stay hidden until they accept your request.', 'LinkedIn, GitHub and Discord are shared only after they accept.', 'We only use people who agreed to matching.'])
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('✓', style: TextStyle(fontSize: 13.5, height: 1.45, color: c.green)), const SizedBox(width: 8), Expanded(child: Text(t, style: const TextStyle(fontSize: 13.5, height: 1.45)))]),
              ),
          ]),
        ),
        const SizedBox(height: pageGap),
        if (limit)
          _Msg(label: 'Limit reached', title: 'You have 3 open requests', body: 'Wait for a reply or cancel one to send another.', button: 'See my requests', onTap: widget.onRequests)
        else
          OneButton('See my requests', onPressed: widget.onRequests),
      ]);
    });
  }
}

class _PickCard extends StatelessWidget {
  const _PickCard(this.p, {required this.onRequest, this.sending = false});
  final TeamPick p;
  final bool sending;
  final VoidCallback onRequest;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    Widget found(String tag, String text) => Padding(
          padding: const EdgeInsets.only(top: 6),
          child: Text.rich(TextSpan(style: const TextStyle(fontSize: 13, height: 1.45), children: [TextSpan(text: tag, style: TextStyle(fontFamily: appFont, fontSize: 10, color: c.green)), TextSpan(text: ' $text')])),
        );
    return OneCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.center, children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(p.label, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
              Text('Name and college hidden', style: TextStyle(fontSize: 12.5, color: c.muted)),
            ]),
          ),
          const SizedBox(width: 8),
          OnePill('Matches ${p.matched} of ${p.needed} skills', tone: PillTone.green),
        ]),
        if (p.canTake.isNotEmpty) ...[
          const MonoLabel('Can take the role of'),
          Padding(padding: const EdgeInsets.only(top: 6, bottom: 10), child: Wrap(spacing: 6, runSpacing: 6, children: [for (final r in p.canTake) OnePill(r, tone: PillTone.blue)])),
        ],
        const MonoLabel('How we found them'),
        if (p.skills.isNotEmpty) found('SKILLS', '${p.skills.join(', ')} listed on their profile'),
        found('HACKATHONS', p.hackathonCount > 0 ? 'In their accomplishments: ${p.hackathonCount}${p.hackathonLast == null ? '' : ', the last in ${p.hackathonLast}'}' : 'None listed yet'),
        if (p.clubSessions > 0) found('CLUB', 'Attended ${p.clubSessions} club session${p.clubSessions == 1 ? '' : 's'}'),
        if (p.sharedInterests.isNotEmpty) found('INTEREST', '${p.sharedInterests.take(2).join(', ')}, like you'),
        const SizedBox(height: 12),
        OneButton(sending ? 'Sending…' : 'Request to join my team', kind: OneButtonKind.primary, onPressed: sending ? null : onRequest),
      ]),
    );
  }
}

// ---------------------------------------------------------------- M23 Saved and alerts

const _alertCopy = <(String, String, String)>[
  ('alertNewMatch', 'New hackathon that matches me', 'The moment one is approved'),
  ('alertDeadline', 'Deadline reminder for saved ones', '3 days and 1 day before'),
  ('alertRequests', 'Intro requests and replies', 'From the team match'),
  ('alertWeekly', 'Weekly picks', 'One short digest on Sunday'),
  ('quietHours', 'Quiet hours', 'No pushes from 10 PM to 8 AM'),
  ('dailyCap', 'Daily limit', 'At most 2 pushes a day, the rest wait for the digest'),
];

class SavedPane extends ConsumerStatefulWidget {
  const SavedPane({super.key, required this.onPicks});
  final VoidCallback onPicks;
  @override
  ConsumerState<SavedPane> createState() => _SavedPaneState();
}

class _SavedPaneState extends ConsumerState<SavedPane> {
  VoidCallback get onPicks => widget.onPicks;
  final Map<String, bool> _following = {}; // interests tapped and being saved: shown at once, put back if refused
  final Map<String, bool> _pending = {}; // the switch shows the new value while it is being saved
  ItemFailure _failure = ItemFailure.none;
  String? _message;
  ItemFailure _alertFailure = ItemFailure.none; // the alert switches keep their own message, apart from the interest chips
  String? _alertMessage;

  /// Follow or unfollow one interest, in the app (DC-338).
  Future<void> _follow(String id, bool on) async {
    setState(() {
      _following[id] = on;
      _failure = ItemFailure.none;
      _message = null;
    });
    final token = await ref.read(sessionStoreProvider).read();
    final r = token == null ? const ItemSaveResult(ok: false, failure: ItemFailure.session) : await ref.read(apiProvider).setFollow(token, id, on);
    if (r.ok) {
      ref.invalidate(zingProfileProvider);
      ref.invalidate(savedProvider);
      try {
        await ref.read(savedProvider.future);
      } on Object {
        // the pane shows its own error
      }
    }
    if (!mounted) return;
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    setState(() {
      _following.remove(id);
      if (!r.ok) {
        _message = r.message ?? (r.fields.values.isEmpty ? null : r.fields.values.first);
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : (r.failure == ItemFailure.fields ? ItemFailure.refused : r.failure);
      }
    });
  }

  /// Turn one push alert on or off (DC-329). The list is read again when it is saved; a failure puts the switch back and says why.
  Future<void> _setAlert(String key, bool on) async {
    setState(() {
      _pending[key] = on;
      _alertMessage = null;
      _alertFailure = ItemFailure.none;
    });
    final token = await ref.read(sessionStoreProvider).read();
    final r = token == null ? const ItemSaveResult(ok: false, failure: ItemFailure.session) : await ref.read(apiProvider).setZingAlert(token, key: key, on: on);
    if (r.ok) {
      try {
        ref.invalidate(savedProvider);
        await ref.read(savedProvider.future);
      } on Object {
        // the pane shows its own load error
      }
    }
    if (!mounted) return;
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    setState(() {
      _pending.remove(key);
      if (!r.ok) {
        _alertMessage = r.message;
        _alertFailure = r.failure == ItemFailure.none ? ItemFailure.unreachable : r.failure;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return _async(ref.watch(savedProvider), () => ref.invalidate(savedProvider), (d) {
      Widget saved() {
        if (d.saved.isEmpty) return _Msg(label: 'Nothing saved', title: 'No bookmarks yet', body: 'Tap the bookmark on any hackathon to keep it here.', button: 'Find your zing', primary: true, onTap: onPicks);
        return _RowsCard(children: [
          for (final s in d.saved)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 12),
              decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(s.title, style: const TextStyle(fontWeight: FontWeight.w600)),
                    Text('${s.formatLabel} · ${s.ended ? 'ended' : dayLabel(s.startsOn)}', style: TextStyle(fontSize: 12.5, color: c.muted)),
                  ]),
                ),
                const SizedBox(width: 8),
                OnePill(s.regLabel, tone: s.ended ? PillTone.neutral : (s.regStatus == 'OPEN' ? PillTone.green : PillTone.blue)),
              ]),
            ),
        ]);
      }

      return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const _Heading('Saved hackathons', 'Your shortlist. We remind you before each deadline.'),
        const SizedBox(height: pageGap),
        saved(),
        const SizedBox(height: pageGap),
        const _Heading('Interests you follow', 'Follow a theme or tech and every new matching hackathon is pushed to you.'),
        const SizedBox(height: pageGap),
        if (failureBanner(_failure, message: _message, what: 'Not changed', done: 'changed') != null) ...[failureBanner(_failure, message: _message, what: 'Not changed', done: 'changed')!, const SizedBox(height: pageGap)],
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            for (var i = 0; i < d.interests.length; i++) ...[
              if (i > 0) const SizedBox(height: 10),
              MonoLabel(d.interests[i].label),
              Padding(padding: const EdgeInsets.only(top: 8), child: Wrap(spacing: 8, runSpacing: 8, children: [for (final it in d.interests[i].items) ZingChip(it.name, on: _following[it.id] ?? it.on, onTap: () => _follow(it.id, !(_following[it.id] ?? it.on)))])),
            ],
          ]),
        ),
        const SizedBox(height: pageGap),
        const _Heading('Push alerts', 'You are in charge. Turn any of these off at any time.'),
        const SizedBox(height: pageGap),
        if (failureBanner(_alertFailure, message: _alertMessage, what: 'Not changed', done: 'changed') != null) ...[failureBanner(_alertFailure, message: _alertMessage, what: 'Not changed', done: 'changed')!, const SizedBox(height: pageGap)],
        _RowsCard(children: [
          for (final a in _alertCopy)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 12),
              decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(a.$2, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                    Text(a.$3, style: TextStyle(fontSize: 12.5, height: 1.4, color: c.muted)),
                  ]),
                ),
                const SizedBox(width: 14),
                OneSwitch(value: _pending[a.$1] ?? d.alerts[a.$1] ?? false, label: a.$2, onChanged: _pending.containsKey(a.$1) ? (_) {} : (v) => _setAlert(a.$1, v)),
              ]),
            ),
        ]),
      ]);
    });
  }
}

// ---------------------------------------------------------------- M19 Zing profile

class ProfilePane extends ConsumerStatefulWidget {
  const ProfilePane({super.key});
  @override
  ConsumerState<ProfilePane> createState() => _ProfilePaneState();
}

class _ProfilePaneState extends ConsumerState<ProfilePane> {
  final Map<String, bool> _pending = {}; // the switch shows the new value while it is being saved
  String? _message;
  ItemFailure _failure = ItemFailure.none;

  /// Turn one privacy switch on or off (DC-331). A refusal (for example matching needs LinkedIn, GitHub and Discord first) puts the switch back and says why.
  Future<void> _setConsent(String key, bool on) async {
    setState(() {
      _pending[key] = on;
      _message = null;
      _failure = ItemFailure.none;
    });
    final token = await ref.read(sessionStoreProvider).read();
    final r = token == null
        ? const ItemSaveResult(ok: false, failure: ItemFailure.session)
        : await ref.read(apiProvider).setZingConsent(token, useAnswers: key == 'useAnswers' ? on : null, showCard: key == 'showCard' ? on : null);
    if (r.ok) {
      try {
        ref.invalidate(zingProfileProvider);
        await ref.read(zingProfileProvider.future);
      } on Object {
        // the pane shows its own load error
      }
    }
    if (!mounted) return;
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    setState(() {
      _pending.remove(key);
      if (!r.ok) {
        final field = r.fields.values.isEmpty ? null : r.fields.values.first;
        _message = r.message ?? field;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : (r.failure == ItemFailure.fields ? ItemFailure.refused : r.failure);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return _async(ref.watch(zingProfileProvider), () => ref.invalidate(zingProfileProvider), (d) {
      void edit() => Navigator.of(context).push(MaterialPageRoute<void>(builder: (ctx) => ZingProfileEditScreen(initial: d, onBack: () => Navigator.of(ctx).pop())));
      Widget box(String value, String placeholder) => GestureDetector(
            onTap: edit,
            behavior: HitTestBehavior.opaque,
            child: Container(
            width: double.infinity,
            constraints: const BoxConstraints(minHeight: 46),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
            decoration: BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(12)),
            child: Text(value.isEmpty ? placeholder : value, style: TextStyle(fontSize: 15, color: value.isEmpty ? c.muted : c.ink)),
          ));
      Widget field(String label, String value, String placeholder, {bool required = false, String? hint}) => OneField(label: label, required: required, hint: hint, child: box(value, placeholder));
      Widget fields(List<Widget> items) => Column(children: [for (var i = 0; i < items.length; i++) ...[if (i > 0) const SizedBox(height: 14), items[i]]]);
      const shown = 'Shown to a member only after you accept their request.';
      Widget consent(String key, String title, String? hint, bool on) => Container(
            padding: const EdgeInsets.symmetric(vertical: 12),
            decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
            child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w500)),
                  if (hint != null) Text(hint, style: TextStyle(fontSize: 12.5, height: 1.4, color: c.muted)),
                ]),
              ),
              const SizedBox(width: 14),
              OneSwitch(value: _pending[key] ?? on, label: title, onChanged: _pending.containsKey(key) ? (_) {} : (v) => _setConsent(key, v)),
            ]),
          );
      return Column(crossAxisAlignment: CrossAxisAlignment.start, children: _gap([
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('What lights you up?', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
            Padding(padding: const EdgeInsets.only(top: 2, bottom: 2), child: Text('Pick what you would happily spend a weekend on. This is what finds your hackathons.', style: TextStyle(fontSize: 13, color: c.muted))),
            for (var i = 0; i < d.interests.length; i++) ...[
              if (i > 0) const SizedBox(height: 12),
              MonoLabel(d.interests[i].label),
              Padding(padding: const EdgeInsets.only(top: 8), child: Wrap(spacing: 8, runSpacing: 8, children: [for (final it in d.interests[i].items) ZingChip(it.name, on: it.on, onTap: edit)])),
            ],
          ]),
        ),
        _Section('Skills and roles', 'Be specific. It helps us suggest people who fill the gaps in your team.', fields([
          field('Skills you have', d.skills, 'React, research, prototyping'),
          field('Tech you are comfortable with', d.tech, 'TypeScript, Python, Figma'),
          field('Roles you want to play', d.rolesHave, 'Backend, UI/UX, presenter'),
          field('Roles you want to learn', d.rolesLearn, 'User research'),
          field('What you can contribute', d.contribution, '', required: true, hint: 'Shown on your match card. 8 to 800 characters.'),
        ])),
        _Section('Travel', 'Tell us how far you can go.', fields([
          field('Your city', d.city, 'Chennai'),
          Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const MonoLabel('Travel flexibility'),
            Padding(padding: const EdgeInsets.only(top: 8), child: Wrap(spacing: 8, runSpacing: 8, children: [for (final t in d.travelOptions) ZingChip(t.label, on: d.travel == t.key, onTap: edit)])),
          ]),
        ])),
        _Section('Online profiles', 'All three are required to turn on matching. If you do not have one yet, create it first.', fields([
          field('LinkedIn profile', d.linkedin, 'https://linkedin.com/in/...', required: true, hint: shown),
          field('GitHub profile', d.github, 'https://github.com/...', required: true, hint: shown),
          field('Discord username', d.discord, 'yourname', required: true, hint: shown),
        ])),
        _Section('Your hackathon history', 'We read this from Skills, My profile, Accomplishments. Add every hackathon you took part in there so matches can see what you have done.', OneButton('Open accomplishments', onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (ctx) => AccomplishmentsScreen(onBack: () => Navigator.of(ctx).pop()))))),
        OneCard(
          padding: 0,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Privacy and consent', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
              Padding(padding: const EdgeInsets.only(top: 2), child: Text('Both are off until you turn them on. You can change them at any time.', style: TextStyle(fontSize: 13, color: c.muted))),
              if (failureBanner(_failure, message: _message, what: 'Not changed', done: 'changed') != null) Padding(padding: const EdgeInsets.only(top: 12), child: failureBanner(_failure, message: _message, what: 'Not changed', done: 'changed')!),
              consent('useAnswers', 'Use my answers to suggest hackathons and teammates', 'The AI sees your interests and skills, never your name, email or phone.', d.useAnswers),
              consent('showCard', 'Let other members see my masked card in team match', null, d.showCard),
            ]),
          ),
        ),
        OneButton('Edit profile', kind: OneButtonKind.primary, onPressed: edit),
      ]));
    });
  }
}

// ---------------------------------------------------------------- M22 Requests and connections

class ConnectScreen extends ConsumerStatefulWidget {
  const ConnectScreen({super.key, required this.onBack, required this.onPane});
  final VoidCallback onBack;
  final void Function(int pane) onPane;
  @override
  ConsumerState<ConnectScreen> createState() => _ConnectScreenState();
}

class _ConnectScreenState extends ConsumerState<ConnectScreen> {
  String? _busy; // "<id>:<action>" while it is being sent
  String? _confirm; // "<id>:<action>" waiting for the second tap
  String? _reportFor, _reason; // the request being reported, and the reason chosen
  String? _notice, _message;
  ItemFailure _failure = ItemFailure.none;

  static const _done = {
    'accept': "Accepted. You now see each other's name, college and links.",
    'decline': 'Declined.',
    'block': 'Blocked. They never see you, and you never see them.',
    'cancel': 'Request cancelled.',
    'remove': 'Connection removed.',
  };
  static const _sure = {
    'block': 'Block this member? They never see you, and you never see them.',
    'remove': "Remove this connection? You will no longer see each other's links.",
  };

  Future<void> _finish(Future<ItemSaveResult> Function(String token) send, String ok, {String? id}) async {
    setState(() {
      _busy = id;
      _confirm = null;
      _notice = null;
      _message = null;
      _failure = ItemFailure.none;
    });
    final token = await ref.read(sessionStoreProvider).read();
    final r = token == null ? const ItemSaveResult(ok: false, failure: ItemFailure.session) : await send(token);
    if (r.ok) ref.invalidate(connectProvider);
    if (!mounted) return;
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    setState(() {
      _busy = null;
      if (r.ok) {
        _notice = ok;
        _reportFor = null;
        _reason = null;
      } else {
        final field = r.fields.values.isEmpty ? null : r.fields.values.first;
        _message = r.message ?? field;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : (r.failure == ItemFailure.fields ? ItemFailure.refused : r.failure);
      }
    });
  }

  /// Answer, cancel or end one request (DC-333). Block and Remove connection ask a second time first.
  void _act(String id, String action) {
    final key = '$id:$action';
    if (_sure.containsKey(action) && _confirm != key) {
      setState(() => _confirm = key);
      return;
    }
    _finish((t) => ref.read(apiProvider).requestAction(t, id, action), _done[action]!, id: key);
  }

  void _sendReport(String id) {
    final reason = _reason;
    if (reason == null) {
      setState(() {
        _failure = ItemFailure.refused;
        _message = 'Choose what went wrong.';
      });
      return;
    }
    _finish((t) => ref.read(apiProvider).reportRequest(t, id, reason), 'Reported and blocked. Reports are private; the other person is not told who reported.', id: '$id:report');
  }

  @override
  Widget build(BuildContext context) {
    final onBack = widget.onBack, onPane = widget.onPane;
    final c = OneColors.of(context);
    final body = _async(ref.watch(connectProvider), () => ref.invalidate(connectProvider), (d) {
      void open(String url) => ref.read(linkOpenerProvider)(Uri.parse(url));
      Widget actionButton(String id, String action, String label, OneButtonKind kind) {
        final key = '$id:$action';
        if (_confirm == key) {
          return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(_sure[action]!, style: TextStyle(fontSize: 13.5, height: 1.5, color: c.ink))),
            OneButton('Yes, ${label.toLowerCase()}', kind: kind, onPressed: () => _act(id, action)),
            const SizedBox(height: 8),
            OneButton('Go back', onPressed: () => setState(() => _confirm = null)),
          ]);
        }
        return OneButton(_busy == key ? 'Please wait' : label, kind: kind, onPressed: _busy != null ? null : () => _act(id, action));
      }

      Widget buttons(String id, List<(String, String, OneButtonKind)> items) => Padding(
            padding: const EdgeInsets.only(top: 12),
            child: Column(children: [for (var i = 0; i < items.length; i++) ...[if (i > 0) const SizedBox(height: 8), actionButton(id, items[i].$1, items[i].$2, items[i].$3)]]),
          );
      Widget reportBox(String id) {
        if (_reportFor != id) {
          return GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => setState(() {
              _reportFor = id;
              _reason = null;
              _confirm = null;
            }),
            child: Padding(padding: const EdgeInsets.only(top: 10), child: Center(child: Text('Report this request', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.red)))),
          );
        }
        return Padding(
          padding: const EdgeInsets.only(top: 12),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('What went wrong?', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
            for (final r in d.reportReasons) OneCheck(value: _reason == r.key, label: r.label, onChanged: (_) => setState(() => _reason = r.key)),
            const SizedBox(height: 4),
            OneButton(_busy == '$id:report' ? 'Please wait' : 'Report and block', kind: OneButtonKind.primary, onPressed: _busy != null ? null : () => _sendReport(id)),
            const SizedBox(height: 8),
            OneButton('Cancel', onPressed: () => setState(() => _reportFor = null)),
            Padding(padding: const EdgeInsets.only(top: 8), child: Text('Reports are private. The other person is not told who reported.', style: TextStyle(fontSize: 12.5, color: c.muted))),
          ]),
        );
      }

      Widget title(String t, [String? sub]) => Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(t, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
              if (sub != null) Text(sub, style: TextStyle(fontSize: 13, color: c.muted)),
            ]),
          );
      Widget link(String text, {String? url, bool last = false}) => GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: url == null ? null : () => open(url),
            child: Container(
              constraints: const BoxConstraints(minHeight: 44),
              padding: const EdgeInsets.symmetric(vertical: 13),
              decoration: BoxDecoration(border: Border(bottom: BorderSide(color: c.border))),
              child: Row(children: [
                Container(width: 38, height: 38, decoration: BoxDecoration(color: c.greenWash, borderRadius: BorderRadius.circular(12)), child: Center(child: OneIcon(url == null ? OneIconShape.person : OneIconShape.link, size: 20, color: c.green))),
                const SizedBox(width: 14),
                Expanded(child: Text(text, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500))),
                if (url != null) OneIcon(OneIconShape.chevron, size: 22, color: c.muted),
              ]),
            ),
          );
      final cards = <Widget>[
        for (final s in d.sent)
          OneCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const MonoLabel('1. You sent a request'),
              title('Request to ${s.label}'),
              ZingFact('Hackathon', s.hackathon),
              Padding(padding: const EdgeInsets.only(top: 10), child: s.pending ? const OnePill('Waiting', tone: PillTone.amber) : const OnePill('Not this time', tone: PillTone.neutral)),
              if (s.pending) buttons(s.id, const [('cancel', 'Cancel request', OneButtonKind.secondary)]),
            ]),
          ),
        for (final r in d.received)
          OneCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const MonoLabel('2. They decide'),
              title('Request to join a team', 'From a hidden member'),
              ZingFact('Hackathon', r.hackathon),
              ZingFact('Their role', r.role ?? 'Not listed'),
              ZingFact('They bring', r.brings ?? 'Not listed'),
              ZingFact('Took part in', r.took),
              buttons(r.id, const [('accept', 'Accept', OneButtonKind.primary), ('decline', 'Not now', OneButtonKind.secondary), ('block', 'Block', OneButtonKind.secondary)]),
              reportBox(r.id),
            ]),
          ),
        for (final k in d.connected)
          OneCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const MonoLabel('3. After they accept'),
              title('Your connection'),
              Padding(padding: const EdgeInsets.only(bottom: 10), child: Text('Both of you now see each other\'s name, college, LinkedIn, GitHub and Discord. Nothing else.', style: TextStyle(fontSize: 13, color: c.muted))),
              Text(k.college == null ? k.name : '${k.name} · ${k.college}', style: const TextStyle(fontWeight: FontWeight.w600)),
              const Padding(padding: EdgeInsets.only(top: 6, bottom: 10), child: Align(alignment: Alignment.centerLeft, child: OnePill('Connected', tone: PillTone.green))),
              link('LinkedIn ↗', url: k.linkedin),
              link('GitHub ↗', url: k.github),
              link('Discord: ${k.discord}'),
              buttons(k.id, const [('remove', 'Remove connection', OneButtonKind.secondary)]),
            ]),
          ),
      ];
      return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (_notice != null) ...[InfoBanner(title: 'Done', body: _notice!), const SizedBox(height: pageGap)],
        if (failureBanner(_failure, message: _message, what: 'Not done', done: 'changed') != null) ...[failureBanner(_failure, message: _message, what: 'Not done', done: 'changed')!, const SizedBox(height: pageGap)],
        if (d.limitReached) ...[_Msg(label: 'Limit reached', title: 'You have ${d.openRequests} open requests', body: 'Wait for a reply or cancel one to send another.'), const SizedBox(height: pageGap)],
        if (cards.isEmpty) ...[_Msg(label: 'Nothing yet', title: 'No requests yet', body: 'Meet your team from Find your team. Requests you send and receive show here.', button: 'Find your team', primary: true, onTap: () => onPane(1)), const SizedBox(height: pageGap)],
        for (final w in cards) ...[w, const SizedBox(height: pageGap)],
        const InfoBanner(title: 'No phone number or email', body: 'Connect on LinkedIn, GitHub or Discord. Phone numbers and emails are never shared.'),
        const SizedBox(height: 6),
        const _Heading('Fair use, so nobody gets spammed', 'Proposed limits. The club team can change them in settings.'),
        const SizedBox(height: pageGap),
        _RowsCard(vertical: 4, children: [
          ZingFact('Open requests you can have', '${d.openRequests} at a time'),
          ZingFact('Requests you can send per day', '${d.perDay}'),
          ZingFact('An unanswered request', 'Expires after ${d.expiryDays} days, with no reminder to them'),
          const ZingFact('After Not now', 'You cannot ask the same member again for this event'),
          const ZingFact('After a Block', 'They never see you, and you never see them'),
          const ZingFact('Reports', 'Reviewed by the club team; repeat offenders lose matching'),
        ]),
      ]);
    });
    return Column(children: [
      OneTopBar(title: 'Requests', onBack: onBack, trailing: const OneBell()),
      Expanded(
        child: RefreshIndicator(
          onRefresh: () async => ref.invalidate(connectProvider),
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.all(pagePadding),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Requests and connections', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
              const SizedBox(height: 4),
              Text('They say yes or no. Only then do you see each other\'s LinkedIn, GitHub and Discord.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
              const SizedBox(height: pageGap),
              ZingPills(pane: 1, onPick: onPane),
              const SizedBox(height: 2),
              body,
            ]),
          ),
        ),
      ),
    ]);
  }
}

/// The four pills under the Hackathons title (boards M18, M19, M21, M22, M23).
class ZingPills extends StatelessWidget {
  const ZingPills({super.key, required this.pane, required this.onPick});
  final int pane;
  final void Function(int pane) onPick;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    Widget pill(int i, String t) {
      final on = i == pane;
      return Semantics(
        button: true,
        selected: on,
        child: GestureDetector(
          onTap: () => onPick(i),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
            decoration: BoxDecoration(color: on ? c.greenWash : c.card, border: Border.all(color: on ? c.green : c.border), borderRadius: BorderRadius.circular(999)),
            child: Text(t, style: TextStyle(fontFamily: appFont, fontSize: 13, fontWeight: FontWeight.w600, letterSpacing: 0, color: on ? c.green : c.muted)),
          ),
        ),
      );
    }

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.only(top: 2, bottom: 12),
      child: Row(children: [pill(0, 'Aha picks'), const SizedBox(width: 8), pill(1, 'Find your team'), const SizedBox(width: 8), pill(2, 'Saved and alerts'), const SizedBox(width: 8), pill(3, 'Zing profile')]),
    );
  }
}
