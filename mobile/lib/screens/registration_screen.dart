import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/fields.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../registration/registration_controller.dart';
import '../registration/registration_models.dart';
import 'loading_screen.dart';

/// Board M03 (First-time registration), DC-306. The fields, locks and wording of the web page; the board's seven fields plus the four the web adds (OQ-331).
/// [onDone] runs once the registration is saved. [onBack] leaves without saving.
class RegistrationScreen extends ConsumerStatefulWidget {
  const RegistrationScreen({super.key, required this.onDone, required this.onBack});
  final VoidCallback onDone, onBack;
  @override
  ConsumerState<RegistrationScreen> createState() => _RegistrationScreenState();
}

class _RegistrationScreenState extends ConsumerState<RegistrationScreen> {
  final _name = TextEditingController();
  final _mobile = TextEditingController();
  final _college = TextEditingController();
  final _start = TextEditingController();
  final _passOut = TextEditingController();
  String? _year, _degree, _department;
  bool _whatsapp = false, _consent = false, _filled = false, _saving = false, _unreachable = false;
  Map<String, String> _errors = {};

  @override
  void dispose() {
    for (final x in [_name, _mobile, _college, _start, _passOut]) {
      x.dispose();
    }
    super.dispose();
  }

  void _fill(RegistrationFormOpen f) {
    if (_filled) return;
    _filled = true;
    _name.text = f.fullName;
    _mobile.text = f.mobile;
    _college.text = f.college;
    _start.text = f.courseStartYear?.toString() ?? '';
    _passOut.text = (f.lockedPassOutYear ?? f.passOutYear)?.toString() ?? '';
    _year = f.lockedYearOfStudy;
  }

  Future<void> _save(RegistrationFormOpen f) async {
    setState(() {
      _saving = true;
      _errors = {};
      _unreachable = false;
    });
    final r = await ref.read(registrationProvider.notifier).save(RegistrationInput(
          fullName: _name.text.trim(),
          mobile: _mobile.text.trim(),
          yearOfStudy: f.lockedYearOfStudy ?? _year ?? '',
          courseStartYear: int.tryParse(_start.text.trim()),
          passOutYear: int.tryParse(_passOut.text.trim()),
          degreeId: _degree ?? '',
          departmentId: _department ?? '',
          college: _college.text.trim(),
          whatsappOptIn: _whatsapp,
          consent: _consent,
        ));
    if (!mounted) return;
    if (r.ok) {
      widget.onDone();
      return;
    }
    setState(() {
      _saving = false;
      _errors = r.errors;
      _unreachable = r.unreachable;
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final data = ref.watch(registrationProvider);
    final f = data.value;
    final Widget body;
    if (f == null) {
      body = data.hasError ? LoadingScreen(offline: true, onRetry: ref.read(registrationProvider.notifier).refresh) : const LoadingScreen();
    } else if (f is! RegistrationFormOpen) {
      body = Padding(
        padding: const EdgeInsets.all(pagePadding),
        child: OneCard(
          child: Text(f is RegistrationOnWebsite ? 'Finish your profile on the website. It needs two more details.' : 'Your registration is complete.', style: const TextStyle(fontSize: 14, height: 1.5)),
        ),
      );
    } else {
      _fill(f);
      final departments = f.departmentsFor(_degree);
      if (_department != null && !departments.any((d) => d.id == _department)) _department = null;
      final lockedYear = f.lockedYearOfStudy;
      body = SingleChildScrollView(
        padding: const EdgeInsets.all(pagePadding),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Tell us about yourself', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
          Padding(padding: const EdgeInsets.only(top: 4), child: Text('We need this once. It appears on your certificates, so check the spelling.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
          const SizedBox(height: pageGap),
          OneCard(
            padding: 18,
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const MonoLabel('First-time registration · one time only'),
              const SizedBox(height: 12),
              OneField(label: 'Full name as on your certificate', required: true, hint: 'You can confirm this once. Later changes go through Super Admin.', error: _errors['fullName'], child: OneInput(controller: _name, invalid: _errors.containsKey('fullName'), semanticsLabel: 'Full name')),
              const SizedBox(height: 16),
              OneField(label: 'Mobile number', required: true, hint: 'For session reminders.', error: _errors['mobile'], child: OneInput(controller: _mobile, keyboardType: TextInputType.phone, digitsOnly: true, maxLength: 10, placeholder: '10-digit number', invalid: _errors.containsKey('mobile'), semanticsLabel: 'Mobile number')),
              const SizedBox(height: 16),
              OneField(
                label: 'Year of study',
                required: true,
                hint: lockedYear != null ? 'Taken from your payment on OSF. You cannot change it here.' : null,
                error: _errors['yearOfStudy'],
                child: lockedYear != null
                    ? OneReadBox(lockedYear, locked: true)
                    : OneSelect<String>(value: _year ?? '', options: f.years, labelOf: (v) => v.isEmpty ? 'Select year' : v, onChanged: (v) => setState(() => _year = v)),
              ),
              const SizedBox(height: 16),
              OneField(
                label: 'College',
                required: true,
                hint: f.collegeLocked ? 'Pre-filled when your college invited you.' : 'Your college or organisation',
                error: _errors['college'],
                child: f.collegeLocked ? OneReadBox(f.college, locked: true) : OneInput(controller: _college, invalid: _errors.containsKey('college'), semanticsLabel: 'College'),
              ),
              const SizedBox(height: 16),
              OneField(label: 'Email', required: true, hint: 'From your sign-in account. Cannot be changed.', child: OneReadBox(f.email, locked: true)),
              const SizedBox(height: 16),
              OneField(label: 'Degree', required: true, error: _errors['degreeId'], child: OneSelect<String>(value: _degree ?? '', options: [for (final d in f.degrees) d.id], labelOf: (v) => v.isEmpty ? 'Select degree' : f.degrees.firstWhere((d) => d.id == v).name, onChanged: (v) => setState(() => _degree = v))),
              const SizedBox(height: 16),
              OneField(label: 'Department', required: true, error: _errors['departmentId'], child: OneSelect<String>(value: _department ?? '', options: [for (final d in departments) d.id], labelOf: (v) => v.isEmpty ? 'Select department' : departments.firstWhere((d) => d.id == v).name, onChanged: (v) => setState(() => _department = v))),
              const SizedBox(height: 16),
              OneField(label: 'Year you started your course', required: true, error: _errors['courseStartYear'], child: OneInput(controller: _start, keyboardType: TextInputType.number, digitsOnly: true, maxLength: 4, placeholder: 'e.g. 2026', invalid: _errors.containsKey('courseStartYear'), semanticsLabel: 'Year you started your course')),
              const SizedBox(height: 16),
              OneField(
                label: 'Passing-out year',
                required: true,
                hint: f.lockedPassOutYear != null ? 'You cannot change this after you register. It decides your price.' : null,
                error: _errors['passOutYear'],
                child: f.lockedPassOutYear != null ? OneReadBox('${f.lockedPassOutYear}', locked: true) : OneInput(controller: _passOut, keyboardType: TextInputType.number, digitsOnly: true, maxLength: 4, placeholder: 'e.g. 2030', invalid: _errors.containsKey('passOutYear'), semanticsLabel: 'Passing-out year'),
              ),
              const SizedBox(height: 16),
              OneCheck(value: _whatsapp, onChanged: (v) => setState(() => _whatsapp = v), label: 'Send me session reminders on WhatsApp.', note: 'optional'),
              const SizedBox(height: 16),
              OneCheck(value: _consent, onChanged: (v) => setState(() => _consent = v), label: 'I am 18 or older and consent to Descience Open Source Club storing my details to run sessions and issue certificates. *'),
              if (_errors['consent'] != null) Padding(padding: const EdgeInsets.only(top: 5), child: Text(_errors['consent']!, style: TextStyle(fontSize: 12, color: c.red))),
              const SizedBox(height: 16),
              OneButton(_saving ? 'Saving' : 'Save and continue', kind: OneButtonKind.primary, onPressed: _saving ? null : () => _save(f)),
              if (_errors['form'] != null) ...[
                const SizedBox(height: 16),
                InfoBanner(danger: true, title: 'Not saved', body: _errors['form']!),
              ],
              if (_unreachable) ...[
                const SizedBox(height: 16),
                // TODO(QUESTION) OQ-332: wording is mine, the board has no state for a failed save.
                const InfoBanner(danger: true, title: 'Not saved', body: 'Could not save. Check your connection and try again.'),
              ],
              const SizedBox(height: 16),
              Text.rich(TextSpan(style: TextStyle(fontSize: 12, color: c.muted), children: [TextSpan(text: '*', style: TextStyle(color: c.red)), const TextSpan(text: ' required')])),
            ]),
          ),
        ]),
      );
    }
    return Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(child: Column(children: [OneTopBar(title: 'Your details', onBack: widget.onBack), Expanded(child: body)])),
    );
  }
}
