import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../hackathons/zing_controller.dart';
import '../hackathons/zing_models.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'zing_panes.dart' show ZingChip;

/// Edit the Zing profile in the app (DC-337, OQ-344). No board draws it: the sections, labels, hints, limits and messages are the web's profile form (and board M19's own wording), shown as inputs.
class ZingProfileEditScreen extends ConsumerStatefulWidget {
  const ZingProfileEditScreen({super.key, required this.initial, required this.onBack});
  final ZingProfileData initial;
  final VoidCallback onBack;
  @override
  ConsumerState<ZingProfileEditScreen> createState() => _ZingProfileEditScreenState();
}

class _ZingProfileEditScreenState extends ConsumerState<ZingProfileEditScreen> {
  late final _skills = TextEditingController(text: widget.initial.skills);
  late final _tech = TextEditingController(text: widget.initial.tech);
  late final _have = TextEditingController(text: widget.initial.rolesHave);
  late final _learn = TextEditingController(text: widget.initial.rolesLearn);
  late final _contribution = TextEditingController(text: widget.initial.contribution);
  late final _city = TextEditingController(text: widget.initial.city);
  late final _linkedin = TextEditingController(text: widget.initial.linkedin);
  late final _github = TextEditingController(text: widget.initial.github);
  late final _discord = TextEditingController(text: widget.initial.discord);
  late final Set<String> _picked = {for (final g in widget.initial.interests) for (final i in g.items) if (i.on) i.id};
  late String? _travel = widget.initial.travel;
  bool _saving = false;
  String? _notice, _message;
  Map<String, String> _errors = {};
  ItemFailure _failure = ItemFailure.none;

  @override
  void dispose() {
    for (final c in [_skills, _tech, _have, _learn, _contribution, _city, _linkedin, _github, _discord]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _errors = {};
      _message = null;
      _notice = null;
      _failure = ItemFailure.none;
    });
    final token = await ref.read(sessionStoreProvider).read();
    final input = ZingProfileInput(
      interestIds: _picked.toList(),
      skills: _skills.text.trim(),
      tech: _tech.text.trim(),
      rolesHave: _have.text.trim(),
      rolesLearn: _learn.text.trim(),
      contribution: _contribution.text.trim(),
      city: _city.text.trim(),
      travel: _travel,
      linkedin: _linkedin.text.trim(),
      github: _github.text.trim(),
      discord: _discord.text.trim(),
    );
    final r = token == null ? const ItemSaveResult(ok: false, failure: ItemFailure.session) : await ref.read(apiProvider).saveZingProfile(token, input);
    if (r.ok) {
      ref.invalidate(zingProfileProvider);
      ref.invalidate(savedProvider);
      ref.invalidate(teamProvider);
    }
    if (!mounted) return;
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    setState(() {
      _saving = false;
      if (r.ok) {
        _notice = 'Profile saved. Your picks refresh within a minute.';
      } else {
        _errors = r.fields;
        _message = r.message ?? (r.fields.values.isEmpty ? null : r.fields.values.first);
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : (r.failure == ItemFailure.fields && r.fields.isEmpty ? ItemFailure.refused : r.failure);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final d = widget.initial;
    final banner = failureBanner(_failure, message: _message, what: 'Not saved', done: 'saved');
    Widget card(String title, String sub, Widget child) => OneCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
            Padding(padding: const EdgeInsets.only(top: 2, bottom: 12), child: Text(sub, style: TextStyle(fontSize: 13, color: c.muted))),
            child,
          ]),
        );
    Widget text(String label, TextEditingController ctl, String key, {String? placeholder, bool required = false, String? hint, int lines = 1, int? max}) => OneField(
          label: label,
          required: required,
          hint: hint,
          error: _errors[key],
          child: OneInput(controller: ctl, placeholder: placeholder, lines: lines, maxLength: max, invalid: _errors.containsKey(key), semanticsLabel: label),
        );
    Widget stack(List<Widget> items) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [for (var i = 0; i < items.length; i++) ...[if (i > 0) const SizedBox(height: 14), items[i]]]);
    const shown = 'Shown to a member only after you accept their request.';
    return Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(
        child: Column(children: [
          OneTopBar(title: 'Edit Zing profile', onBack: widget.onBack),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(pagePadding),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                if (_notice != null) ...[InfoBanner(title: 'Done', body: _notice!), const SizedBox(height: pageGap)],
                card(
                  'What lights you up?',
                  'Pick what you would happily spend a weekend on. This is what finds your hackathons.',
                  Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    for (var i = 0; i < d.interests.length; i++) ...[
                      if (i > 0) const SizedBox(height: 12),
                      MonoLabel(d.interests[i].label),
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Wrap(spacing: 8, runSpacing: 8, children: [
                          for (final it in d.interests[i].items) ZingChip(it.name, on: _picked.contains(it.id), onTap: () => setState(() => _picked.contains(it.id) ? _picked.remove(it.id) : _picked.add(it.id))),
                        ]),
                      ),
                    ],
                  ]),
                ),
                const SizedBox(height: pageGap),
                card(
                  'Skills and roles',
                  'Be specific. It helps us suggest people who fill the gaps in your team.',
                  stack([
                    text('Skills you have', _skills, 'skills', placeholder: 'React, research, prototyping', max: 300),
                    text('Tech you are comfortable with', _tech, 'tech', placeholder: 'TypeScript, Python, Figma', max: 300),
                    text('Roles you want to play', _have, 'rolesHave', placeholder: 'Backend, UI/UX, presenter', max: 200),
                    text('Roles you want to learn', _learn, 'rolesLearn', placeholder: 'User research', max: 200),
                    text('What you can contribute', _contribution, 'contribution', lines: 4, max: 800, hint: 'Shown on your match card. 8 to 800 characters.'),
                  ]),
                ),
                const SizedBox(height: pageGap),
                card(
                  'Travel',
                  'Tell us how far you can go.',
                  stack([
                    text('Your city', _city, 'city', placeholder: 'Chennai', max: 80),
                    OneField(
                      label: 'Travel flexibility',
                      error: _errors['travel'],
                      child: Wrap(spacing: 8, runSpacing: 8, children: [for (final t in d.travelOptions) ZingChip(t.label, on: _travel == t.key, onTap: () => setState(() => _travel = t.key))]),
                    ),
                  ]),
                ),
                const SizedBox(height: pageGap),
                card(
                  'Online profiles',
                  'All three are required to turn on matching. If you do not have one yet, create it first.',
                  stack([
                    text('LinkedIn profile', _linkedin, 'linkedin', placeholder: 'https://linkedin.com/in/...', required: true, hint: shown),
                    text('GitHub profile', _github, 'github', placeholder: 'https://github.com/...', required: true, hint: shown),
                    text('Discord username', _discord, 'discord', placeholder: 'yourname', required: true, hint: shown),
                  ]),
                ),
                const SizedBox(height: pageGap),
                OneButton(_saving ? 'Saving' : 'Save profile', kind: OneButtonKind.primary, onPressed: _saving ? null : _save),
                if (banner != null) ...[const SizedBox(height: 16), banner],
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}
