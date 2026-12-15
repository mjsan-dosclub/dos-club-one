import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/format.dart';
import '../core/icons.dart';
import '../core/links.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/skills_controller.dart';
import '../skills/skills_models.dart';
import 'loading_screen.dart';
import 'registration_screen.dart';
import 'week_report_screen.dart';
import 'target_role_screen.dart';
import 'gap_level_screen.dart';
import 'about_screen.dart';
import 'accomplishments_screen.dart';
import 'personal_screen.dart';
import 'certifications_screen.dart';
import 'education_screen.dart';
import 'internships_screen.dart';
import 'projects_screen.dart';
import 'skill_levels_screen.dart';
import 'tools_screen.dart';

enum _Pane { record, profile, career, internships }

const _paneNames = {_Pane.record: 'My record', _Pane.profile: 'My profile', _Pane.career: 'Career plan', _Pane.internships: 'Internships'};
const _paneSub = {
  _Pane.record: 'Your skills, mapped to real roles. Keep them current to see your readiness.',
  _Pane.profile: 'Everything here feeds your readiness and the roles we suggest.',
  _Pane.career: 'Pick a target role. We show what to learn next.',
  _Pane.internships: 'Your internship program with DOS Club.',
};

/// Boards M14 to M17 (Skills tab): four panes behind a pill menu. Read only; Edit, Add and Upload open the website (DC-300).
class SkillsTab extends ConsumerStatefulWidget {
  const SkillsTab({super.key, required this.onOpenSession});
  final void Function(int id) onOpenSession;
  @override
  ConsumerState<SkillsTab> createState() => _SkillsTabState();
}

class _SkillsTabState extends ConsumerState<SkillsTab> {
  _Pane _pane = _Pane.record;

  void _openRegistration(BuildContext context) {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (ctx) => RegistrationScreen(
        onDone: () {
          Navigator.of(ctx).pop();
          ref.read(skillsProvider.notifier).refresh();
        },
        onBack: () => Navigator.of(ctx).pop(),
      ),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(skillsProvider);
    final d = data.value;
    final Widget body;
    if (!data.hasValue) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(skillsProvider.notifier).refresh) : const LoadingScreen();
    } else {
      body = RefreshIndicator(
        onRefresh: ref.read(skillsProvider.notifier).refresh,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('Skills', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            const SizedBox(height: 4),
            Text(_paneSub[_pane]!, style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
            const SizedBox(height: pageGap),
            _Pills(_pane, (p) => setState(() => _pane = p)),
            const SizedBox(height: 2),
            if (d == null)
              // OQ-306 closed by DC-306: a student who has not registered finishes it here (M03); one who only misses the two years is sent to the website (OQ-330).
              OneCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('Skills opens once you finish your registration.', style: TextStyle(fontSize: 14, height: 1.5)),
                  const SizedBox(height: 12),
                  OneButton('Finish registration', kind: OneButtonKind.primary, onPressed: () => _openRegistration(context)),
                ]),
              )
            else
              switch (_pane) {
                _Pane.record => _Record(d, onPane: (p) => setState(() => _pane = p)),
                _Pane.profile => _ProfilePane(d),
                _Pane.career => _Career(d, onOpenSession: widget.onOpenSession),
                _Pane.internships => _Internships(d),
              },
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
      Expanded(child: body),
    ]);
  }
}

class _Pills extends StatelessWidget {
  const _Pills(this.pane, this.onPick);
  final _Pane pane;
  final ValueChanged<_Pane> onPick;
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.only(top: 2, bottom: 12),
      child: Row(children: [
        for (final p in _Pane.values) ...[
          Semantics(
            button: true,
            selected: p == pane,
            child: GestureDetector(
              onTap: () => onPick(p),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
                decoration: BoxDecoration(color: p == pane ? c.greenWash : c.card, border: Border.all(color: p == pane ? c.green : c.border), borderRadius: BorderRadius.circular(999)),
                child: Text(_paneNames[p]!, style: TextStyle(fontSize: 13, fontWeight: p == pane ? FontWeight.w600 : FontWeight.w500, color: p == pane ? c.green : c.muted)),
              ),
            ),
          ),
          if (p != _Pane.values.last) const SizedBox(width: 8),
        ],
      ]),
    );
  }
}

Widget _gap() => const SizedBox(height: pageGap);

Widget _h(String t, {String? sub, required OneColors c}) => Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(t, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
        if (sub != null) Text(sub, style: TextStyle(fontSize: 13, height: 1.5, color: c.muted)),
      ]),
    );

BoxDecoration _list(OneColors c) => BoxDecoration(color: c.card, border: Border.all(color: c.border), borderRadius: BorderRadius.circular(16), boxShadow: const [BoxShadow(color: Color(0x0D10222B), blurRadius: 24, offset: Offset(0, 8))]);

PillTone _levelTone(String? level) => level == null ? PillTone.amber : (level == 'Beginner' ? PillTone.neutral : PillTone.blue);

/// The weekly report is sent from the app (DC-327); the list is read again when the student comes back.
void _openWeekReport(BuildContext context, WidgetRef ref, InternshipItem p, WeekReport w) {
  Navigator.of(context)
      .push(MaterialPageRoute<void>(builder: (ctx) => WeekReportScreen(program: p, week: w, onBack: () => Navigator.of(ctx).pop())))
      .then((_) => ref.read(skillsProvider.notifier).refresh());
}

/// Skills with levels is edited in the app (DC-313); "Add to my skills" on a suggestion opens it too (DC-326).
void _openLevels(BuildContext context, WidgetRef ref) {
  Navigator.of(context)
      .push(MaterialPageRoute<void>(builder: (ctx) => SkillLevelsScreen(onBack: () => Navigator.of(ctx).pop())))
      .then((_) => ref.read(skillsProvider.notifier).refresh());
}

void _openTargetRole(BuildContext context, WidgetRef ref) {
  ref.read(skillsNoticeProvider.notifier).set(null);
  Navigator.of(context)
      .push(MaterialPageRoute<void>(builder: (ctx) => TargetRoleScreen(onBack: () => Navigator.of(ctx).pop())))
      .then((_) => ref.read(skillsProvider.notifier).refresh());
}

void _openGapLevel(BuildContext context, WidgetRef ref, SkillsData d, GapLine g) {
  ref.read(skillsNoticeProvider.notifier).set(null);
  Navigator.of(context)
      .push(MaterialPageRoute<void>(builder: (ctx) => GapLevelScreen(gap: g, levels: d.levels, onBack: () => Navigator.of(ctx).pop())))
      .then((_) => ref.read(skillsProvider.notifier).refresh());
}

void _openWeb(WidgetRef ref, SkillsData d, String path) => ref.read(linkOpenerProvider)(Uri.parse('${d.webUrl}$path'));

// ---- M14 My record ----
class _Record extends ConsumerWidget {
  const _Record(this.d, {required this.onPane});
  final SkillsData d;
  final ValueChanged<_Pane> onPane;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final t = d.target;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (d.newRoles > 0) ...[
        InfoBanner(title: 'NEW THIS WEEK', body: '${d.newRoles} new ${d.newRoles == 1 ? 'role was' : 'roles were'} added. Check how your skills match.'),
        _gap(),
      ],
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Readiness for your target role'),
          if (t != null) ...[
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
                Flexible(child: Text(t.name, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600))),
                Text('${t.percent}%', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w600, color: c.green)),
              ]),
            ),
            OneMeter(t.percent),
            Text('${t.met} of ${t.total} required skills at the level needed. ${t.gaps} ${t.gaps == 1 ? 'gap' : 'gaps'}.', style: TextStyle(fontSize: 13, color: c.muted)),
            const SizedBox(height: 12),
            OneButton('Open career plan', onPressed: () => onPane(_Pane.career)),
          ] else ...[
            Padding(padding: const EdgeInsets.only(top: 10), child: Text('No target role yet. Pick one and we show what to learn next.', style: TextStyle(fontSize: 13.5, color: c.muted))),
            const SizedBox(height: 12),
            OneButton('Choose a target role', kind: OneButtonKind.primary, onPressed: () => onPane(_Pane.career)),
          ],
        ]),
      ),
      _gap(),
      _h('Suggested for you', sub: 'Because you added a project or internship, or attended a session', c: c),
      _gap(),
      if (d.suggested.isEmpty)
        Text('Nothing new right now. Add a project or an internship and suggestions appear here.', style: TextStyle(fontSize: 13, color: c.muted))
      else
        for (final s in d.suggested) ...[
          OneCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(s.title, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
              Padding(padding: const EdgeInsets.only(top: 2, bottom: 10), child: Text(s.body, style: TextStyle(fontSize: 13, color: c.muted))),
              OneButton('Add to my skills', onPressed: () => _openLevels(context, ref)),
            ]),
          ),
          _gap(),
        ],
      _h('Your skills', c: c),
      _gap(),
      if (d.mySkills.isEmpty)
        Text('You have not rated any skills yet.', style: TextStyle(fontSize: 13, color: c.muted))
      else
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          decoration: _list(c),
          child: Column(children: [
            for (var i = 0; i < d.mySkills.length; i++)
              Container(
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(border: i == d.mySkills.length - 1 ? null : Border(bottom: BorderSide(color: c.border))),
                child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                  Flexible(child: Text(d.mySkills[i].name, style: TextStyle(fontSize: 14, color: c.muted))),
                  const SizedBox(width: 12),
                  OnePill(d.mySkills[i].level ?? 'Not added', tone: _levelTone(d.mySkills[i].level)),
                ]),
              ),
          ]),
        ),
      _gap(),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Profile'),
          Padding(padding: const EdgeInsets.only(top: 4), child: Text('${d.completeness}% complete', style: const TextStyle(fontWeight: FontWeight.w600))),
          OneMeter(d.completeness),
          Text('Add certifications and tools to reach 100%.', style: TextStyle(fontSize: 13, color: c.muted)),
        ]),
      ),
    ]);
  }
}

// ---- M15 My profile ----
class _ProfilePane extends ConsumerWidget {
  const _ProfilePane(this.d);
  final SkillsData d;

  /// Key skills and tools are edited here, not on the website (DC-312); the counts are read again when the student comes back.
  void _openAbout(BuildContext context, WidgetRef ref) {
    Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (ctx) => AboutScreen(onBack: () => Navigator.of(ctx).pop())))
        .then((_) => ref.read(skillsProvider.notifier).refresh());
  }

  void _openPersonal(BuildContext context, WidgetRef ref) {
    Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (ctx) => PersonalScreen(onBack: () => Navigator.of(ctx).pop())))
        .then((_) => ref.read(skillsProvider.notifier).refresh());
  }

  void _openAccomplishments(BuildContext context, WidgetRef ref) {
    Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (ctx) => AccomplishmentsScreen(onBack: () => Navigator.of(ctx).pop())))
        .then((_) => ref.read(skillsProvider.notifier).refresh());
  }

  void _openCertifications(BuildContext context, WidgetRef ref) {
    Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (ctx) => CertificationsScreen(onBack: () => Navigator.of(ctx).pop())))
        .then((_) => ref.read(skillsProvider.notifier).refresh());
  }

  void _openInternships(BuildContext context, WidgetRef ref) {
    Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (ctx) => InternshipsScreen(onBack: () => Navigator.of(ctx).pop())))
        .then((_) => ref.read(skillsProvider.notifier).refresh());
  }

  void _openEducation(BuildContext context, WidgetRef ref) {
    Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (ctx) => EducationScreen(onBack: () => Navigator.of(ctx).pop())))
        .then((_) => ref.read(skillsProvider.notifier).refresh());
  }

  void _openProjects(BuildContext context, WidgetRef ref) {
    Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (ctx) => ProjectsScreen(onBack: () => Navigator.of(ctx).pop())))
        .then((_) => ref.read(skillsProvider.notifier).refresh());
  }

  void _openTools(BuildContext context, WidgetRef ref) {
    Navigator.of(context)
        .push(MaterialPageRoute<void>(builder: (ctx) => ToolsScreen(onBack: () => Navigator.of(ctx).pop())))
        .then((_) => ref.read(skillsProvider.notifier).refresh());
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    (String, PillTone) status(ProfileRow r) {
      if (r.count != null) {
        if (r.count! > 0) return ('${r.count} added', PillTone.blue);
        return r.id == 'resume' ? ('Missing', PillTone.amber) : ('None yet', PillTone.neutral);
      }
      if (r.percent >= 100) return ('Complete', PillTone.green);
      if (r.percent > 0) return ('${r.percent}% done', PillTone.amber);
      return r.id == 'resume' ? ('Missing', PillTone.amber) : ('None yet', PillTone.neutral);
    }

    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        decoration: _list(c),
        child: Column(children: [
          for (var i = 0; i < d.sections.length; i++)
            Builder(builder: (_) {
              final r = d.sections[i];
              final (label, tone) = status(r);
              return GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: r.id == 'tools' ? () => _openTools(context, ref) : r.id == 'skills' ? () => _openLevels(context, ref) : r.id == 'projects' ? () => _openProjects(context, ref) : r.id == 'education' ? () => _openEducation(context, ref) : r.id == 'internships' ? () => _openInternships(context, ref) : r.id == 'certifications' ? () => _openCertifications(context, ref) : r.id == 'accomplishments' ? () => _openAccomplishments(context, ref) : r.id == 'personal' ? () => _openPersonal(context, ref) : r.id == 'about' ? () => _openAbout(context, ref) : () => _openWeb(ref, d, '/profile'),
                child: Container(
                  padding: const EdgeInsets.symmetric(vertical: 13),
                  decoration: BoxDecoration(border: i == d.sections.length - 1 ? null : Border(bottom: BorderSide(color: c.border))),
                  child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                    Expanded(
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(r.title, style: const TextStyle(fontSize: 14.5, fontWeight: FontWeight.w600)),
                        Text(r.sub, style: TextStyle(fontSize: 12.5, color: c.muted)),
                        Padding(padding: const EdgeInsets.only(top: 5), child: OnePill(label, tone: tone)),
                      ]),
                    ),
                    const SizedBox(width: 10),
                    Text(status(r).$1 == 'Complete' && r.verb != 'Edit' ? 'Edit' : r.verb, style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue)),
                  ]),
                ),
              );
            }),
        ]),
      ),
      _gap(),
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Completeness'),
          Padding(padding: const EdgeInsets.only(top: 4), child: Text('${d.completeness}%', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600))),
          OneMeter(d.completeness),
          Text('Every new project or internship you add triggers fresh skill suggestions.', style: TextStyle(fontSize: 13, color: c.muted)),
        ]),
      ),
    ]);
  }
}

// ---- M16 Career plan ----
class _Career extends ConsumerWidget {
  const _Career(this.d, {required this.onOpenSession});
  final SkillsData d;
  final void Function(int id) onOpenSession;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final t = d.target;
    Widget row(Widget left, Widget? right, bool last) => Container(
          padding: const EdgeInsets.symmetric(vertical: 12),
          decoration: BoxDecoration(border: last ? null : Border(bottom: BorderSide(color: c.border))),
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, crossAxisAlignment: CrossAxisAlignment.center, children: [Expanded(child: left), if (right != null) ...[const SizedBox(width: 10), right]]),
        );
    final notice = ref.watch(skillsNoticeProvider);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      if (notice != null) ...[InfoBanner(title: 'Done', body: notice), const SizedBox(height: pageGap)],
      OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const MonoLabel('Target role'),
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => _openTargetRole(context, ref),
            child: Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                Flexible(child: Text(t?.name ?? 'No target role yet', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600))),
                Text('${t != null ? 'Change' : 'Choose'} ▾', style: TextStyle(fontWeight: FontWeight.w600, color: c.blue)),
              ]),
            ),
          ),
          if (t != null) ...[
            OneMeter(t.percent),
            Text.rich(TextSpan(style: const TextStyle(fontSize: 13.5), children: [
              TextSpan(text: '${t.percent}% ready.', style: const TextStyle(fontWeight: FontWeight.w700)),
              TextSpan(text: ' ${t.gaps} ${t.gaps == 1 ? 'skill' : 'skills'} to close.'),
            ])),
          ],
        ]),
      ),
      _gap(),
      _h('Skill gaps', c: c),
      _gap(),
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        decoration: _list(c),
        child: t == null
            ? Padding(padding: const EdgeInsets.symmetric(vertical: 14), child: Text('Choose a target role to see which skills to close.', style: TextStyle(fontSize: 13, color: c.muted)))
            : d.gaps.isEmpty
                ? Padding(padding: const EdgeInsets.symmetric(vertical: 14), child: Text('No gaps. You meet every required skill.', style: TextStyle(fontSize: 13, color: c.muted)))
                : Column(children: [
                    for (var i = 0; i < d.gaps.length; i++)
                      row(
                        Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Text(d.gaps[i].name, style: const TextStyle(fontWeight: FontWeight.w600)),
                          Text('Needed: ${d.gaps[i].needed} · You: ${d.gaps[i].you ?? 'None'}', style: TextStyle(fontSize: 12.5, color: c.muted)),
                        ]),
                        GestureDetector(onTap: d.gaps[i].code.isEmpty ? () => _openWeb(ref, d, '/career-plan') : () => _openGapLevel(context, ref, d, d.gaps[i]), child: Text('Update', style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600, color: c.blue))),
                        i == d.gaps.length - 1,
                      ),
                  ]),
      ),
      if (d.roadmap.isNotEmpty) ...[
        _gap(),
        _h('Roadmap', c: c),
        _gap(),
        OneCard(
          child: Column(children: [
            for (var i = 0; i < d.roadmap.length; i++)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 10),
                child: Row(children: [
                  Container(width: 28, height: 28, alignment: Alignment.center, decoration: BoxDecoration(color: d.roadmap[i].done ? c.greenWash : c.track, shape: BoxShape.circle), child: Text('${i + 1}', style: TextStyle(fontWeight: FontWeight.w700, color: d.roadmap[i].done ? c.green : c.muted))),
                  const SizedBox(width: 12),
                  Expanded(child: Text(d.roadmap[i].text, style: const TextStyle(fontSize: 14.5))),
                ]),
              ),
          ]),
        ),
      ],
      _gap(),
      _h('Recommended sessions', c: c),
      _gap(),
      Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
        decoration: _list(c),
        child: d.sessions.isEmpty
            ? Padding(padding: const EdgeInsets.symmetric(vertical: 14), child: Text('No upcoming sessions yet.', style: TextStyle(fontSize: 13, color: c.muted)))
            : Column(children: [
                for (var i = 0; i < d.sessions.length; i++)
                  GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => onOpenSession(d.sessions[i].id),
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 44),
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      decoration: BoxDecoration(border: i == d.sessions.length - 1 ? null : Border(bottom: BorderSide(color: c.border))),
                      child: Row(children: [
                        Container(width: 38, height: 38, decoration: BoxDecoration(color: c.greenWash, borderRadius: BorderRadius.circular(12)), child: Center(child: OneIcon(OneIconShape.calendar, size: 20, color: c.green))),
                        const SizedBox(width: 14),
                        Expanded(child: Text('EP ${d.sessions[i].episode ?? '–'} · ${d.sessions[i].title ?? 'Untitled'}', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500))),
                        OneIcon(OneIconShape.chevron, size: 22, color: c.muted),
                      ]),
                    ),
                  ),
              ]),
      ),
    ]);
  }
}

// ---- M17 Internships ----
class _Internships extends ConsumerWidget {
  const _Internships(this.d);
  final SkillsData d;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    if (d.internships.isEmpty) {
      return OneCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('No internship assigned yet', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
          Padding(padding: const EdgeInsets.only(top: 2), child: Text('When the DOS Club team assigns you to an international internship, it appears here with its details and weekly report upload.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
        ]),
      );
    }
    (String, PillTone) pill(WeekReport r) => switch (r.state) {
          'accepted' => ('Reviewed', PillTone.blue),
          'submitted' => ('Submitted', PillTone.green),
          'revision' => ('Needs revision', PillTone.red),
          'missing' => ('Missing', PillTone.red),
          _ => (r.due != null ? 'Due ${_weekday(r.due!)}' : 'Upcoming', PillTone.amber),
        };
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (final p in d.internships) ...[
        OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const MonoLabel('Current assignment'),
            Padding(padding: const EdgeInsets.only(top: 6), child: Text('${p.title} · ${p.company}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600))),
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text('${p.startDate == null ? 'Start date to be announced' : (p.week > 0 ? 'Week ${p.week} of ${p.weeks}' : 'Starts ${dayLabel(p.startDate!)}')} · Mentor: ${p.mentor ?? 'Not set'}', style: TextStyle(fontSize: 13.5, color: c.muted)),
            ),
            OneMeter(p.weeks == 0 ? 0 : (p.week * 100 / p.weeks).round()),
          ]),
        ),
        _gap(),
        _h('Weekly reports', c: c),
        _gap(),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
          decoration: _list(c),
          child: p.startDate == null
              ? Padding(padding: const EdgeInsets.symmetric(vertical: 10), child: Text('Uploads open once your coordinator sets the start date.', style: TextStyle(fontSize: 14, color: c.muted)))
              : Column(children: [
                  for (var i = 0; i < p.reports.length; i++)
                    Container(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      decoration: BoxDecoration(border: i == p.reports.length - 1 ? null : Border(bottom: BorderSide(color: c.border))),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                          Text('Week ${p.reports[i].weekNo}', style: TextStyle(fontSize: 14, color: c.muted)),
                          OnePill(pill(p.reports[i]).$1, tone: pill(p.reports[i]).$2),
                        ]),
                        if (p.reports[i].feedback != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text('Coordinator feedback: ${p.reports[i].feedback}', style: TextStyle(fontSize: 13, height: 1.45, color: c.muted))),
                      ]),
                    ),
                ]),
        ),
        if (p.startDate != null && _target(p) != null) ...[
          _gap(),
          OneButton('Submit week ${_target(p)!.weekNo} report', kind: OneButtonKind.primary, onPressed: p.id.isEmpty ? () => _openWeb(ref, d, '/internships') : () => _openWeekReport(context, ref, p, _target(p)!)),
        ],
        _gap(),
      ],
      const InfoBanner(title: 'When you finish', body: 'A completed internship adds to your profile and suggests the skills it used.'),
    ]);
  }

  // The newest week still open for a report (as the web's Submit button).
  WeekReport? _target(InternshipItem p) {
    for (final r in p.reports) {
      if (r.state == 'upcoming' || r.state == 'missing' || r.state == 'revision') return r;
    }
    return null;
  }
}

String _weekday(String iso) {
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return names[DateTime.parse('${iso}T12:00:00Z').weekday - 1];
}
