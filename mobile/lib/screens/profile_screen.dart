import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/fields.dart';
import '../core/unsaved.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../profile/profile_controller.dart';
import '../profile/profile_models.dart';
import 'loading_screen.dart';

/// Board M30 (My profile). The phone changes the mobile number, LinkedIn, GitHub and the WhatsApp choice; everything else is shown only (DC-293).
class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key, required this.onBack});
  final VoidCallback onBack;
  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  final _mobile = TextEditingController(), _linkedin = TextEditingController(), _github = TextEditingController();
  final _mobileFocus = FocusNode(), _linkedinFocus = FocusNode(), _githubFocus = FocusNode();
  bool _filled = false, _whatsapp = false, _saving = false, _saved = false, _unreachable = false;
  Map<String, String> _errors = {};

  String _was = ''; // the form as it is saved
  String _now() => [_mobile.text, _linkedin.text, _github.text, '$_whatsapp'].join('\u0001');
  late final Unsaved _unsaved;

  @override
  void initState() {
    super.initState();
    _unsaved = ref.read(unsavedProvider);
  }

  Future<void> _back() async {
    if (await okToLeave(context, _unsaved)) widget.onBack();
  }

  @override
  void dispose() {
    _unsaved.any = false;
    for (final x in [_mobile, _linkedin, _github]) {
      x.dispose();
    }
    for (final x in [_mobileFocus, _linkedinFocus, _githubFocus]) {
      x.dispose();
    }
    super.dispose();
  }

  void _fill(ProfileData d) {
    if (_filled) return;
    _filled = true;
    _mobile.text = d.mobile ?? '';
    _linkedin.text = d.linkedinUrl ?? '';
    _github.text = d.githubUrl ?? '';
    _whatsapp = d.whatsappOptIn;
    _was = _now();
  }

  void _addNow(ProfileData d) {
    final node = _linkedinFocus;
    node.requestFocus();
    if (node.context != null) Scrollable.ensureVisible(node.context!, duration: const Duration(milliseconds: 200));
  }

  Future<void> _save() async {
    final mobile = _mobile.text.trim();
    if (!RegExp(r'^\d{10}$').hasMatch(mobile)) {
      setState(() {
        _errors = {'mobile': 'Enter a 10-digit mobile number'};
        _saved = false;
        _unreachable = false;
      });
      return;
    }
    setState(() {
      _saving = true;
      _errors = {};
      _saved = false;
      _unreachable = false;
    });
    final r = await ref.read(profileProvider.notifier).save(ProfileEdit(mobile: mobile, linkedinUrl: _linkedin.text.trim(), githubUrl: _github.text.trim(), whatsappOptIn: _whatsapp));
    if (!mounted) return;
    setState(() {
      _saving = false;
      _saved = r.ok;
      if (r.ok) _was = _now();
      _errors = r.fields;
      _unreachable = r.unreachable;
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(profileProvider);
    final d = data.value;
    final Widget body;
    if (d == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(profileProvider.notifier).refresh) : const LoadingScreen();
    } else {
      _fill(d);
      body = SingleChildScrollView(
        padding: const EdgeInsets.all(pagePadding),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('My profile', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
          Padding(padding: const EdgeInsets.only(top: 4), child: Text('Your details. They appear on your certificates and Passport.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
          const SizedBox(height: pageGap),
          OneCard(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              OneField(label: 'Full name', required: true, hint: 'Changes go through Super Admin.', child: OneReadBox(d.name)),
              const SizedBox(height: 16),
              OneField(label: 'Email', required: true, hint: 'From your sign-in account. Cannot be changed.', child: OneReadBox(d.email)),
              const SizedBox(height: 16),
              OneField(
                label: 'Mobile number',
                hint: 'Optional. Used for session reminders.',
                error: _errors['mobile'],
                child: OneInput(controller: _mobile, focusNode: _mobileFocus, keyboardType: TextInputType.phone, digitsOnly: true, maxLength: 10, prefix: '+91', invalid: _errors.containsKey('mobile'), semanticsLabel: 'Mobile number'),
              ),
              const SizedBox(height: 16),
              OneField(label: 'College', required: true, child: OneReadBox(d.college ?? '')),
              const SizedBox(height: 16),
              OneField(label: 'Year of study', required: true, child: OneReadBox(d.yearOfStudy ?? '', arrow: true)),
              const SizedBox(height: 16),
              OneField(label: 'Passing-out year', required: true, hint: 'Locked after you register.', child: OneReadBox('${d.passOutYear ?? ''}', locked: true)),
              const SizedBox(height: 16),
              OneField(label: 'Degree', required: true, child: OneReadBox(d.degree ?? '', arrow: true)),
              const SizedBox(height: 16),
              OneField(label: 'Department', required: true, child: OneReadBox(d.department ?? '', arrow: true)),
              const SizedBox(height: 16),
              OneField(label: 'LinkedIn profile', required: true, hint: 'Required.', error: _errors['linkedinUrl'], child: OneInput(controller: _linkedin, focusNode: _linkedinFocus, keyboardType: TextInputType.url, invalid: _errors.containsKey('linkedinUrl'), semanticsLabel: 'LinkedIn profile')),
              const SizedBox(height: 16),
              // TODO(QUESTION) OQ-287: the board marks GitHub required; owner made it optional (DC-294). The hint wording is mine.
              OneField(label: 'GitHub profile', hint: 'Optional.', error: _errors['githubUrl'], child: OneInput(controller: _github, focusNode: _githubFocus, keyboardType: TextInputType.url, invalid: _errors.containsKey('githubUrl'), semanticsLabel: 'GitHub profile')),
              const SizedBox(height: 16),
              OneCheck(value: _whatsapp, onChanged: (v) => setState(() => _whatsapp = v), label: 'Send me session reminders on WhatsApp.', note: 'optional'),
            ]),
          ),
          if (d.linksMissing) ...[
            const SizedBox(height: pageGap),
            OneCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const MonoLabel('Missing details'),
                // TODO(QUESTION) OQ-287: card wording changed because only LinkedIn is required now; the words are mine.
                const Padding(padding: EdgeInsets.only(top: 6), child: Text('Add your LinkedIn', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
                Padding(padding: const EdgeInsets.only(top: 2), child: Text('It is required. Open My profile to add it.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
                const SizedBox(height: 12),
                OneButton('Add now', kind: OneButtonKind.primary, onPressed: () => _addNow(d)),
              ]),
            ),
          ],
        ]),
      );
    }
    return ListenableBuilder(
      listenable: Listenable.merge([_mobile, _linkedin, _github]),
      builder: (context, _) {
        _unsaved.any = _filled && _now() != _was; // Home asks before Back, a bottom tab or the bell drops it
        return Column(children: [
          OneTopBar(title: 'My profile', onBack: _back, trailing: const OneBell()),
          Expanded(child: body),
          if (d != null)
            SaveBar(children: [
              // TODO(QUESTION) OQ-283: wording is mine, the board has no state after saving or for a failed save.
              if (_saved) ...[const InfoBanner(title: 'Saved', body: 'Your details are updated.'), const SizedBox(height: 12)],
              if (_unreachable) ...[const InfoBanner(danger: true, title: 'Not saved', body: 'Could not save. Check your connection and try again.'), const SizedBox(height: 12)],
              OneButton(_saving ? 'Saving' : 'Save changes', kind: OneButtonKind.primary, onPressed: _saving ? null : _save),
            ]),
        ]);
      },
    );
  }
}
