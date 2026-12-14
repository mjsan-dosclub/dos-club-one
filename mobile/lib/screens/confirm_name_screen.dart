import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../certificates/certificates_controller.dart';
import '../core/failure_banner.dart';
import '../core/fields.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';
import '../skills/tools_models.dart' show ItemFailure;

/// Confirm the name printed on certificates, in the app (DC-334, OQ-342). No board draws it: the heading, text, field and limits are the web's "Confirm the name for your certificates".
class ConfirmNameScreen extends ConsumerStatefulWidget {
  const ConfirmNameScreen({super.key, required this.suggested, required this.onBack});
  final String suggested;
  final VoidCallback onBack;
  @override
  ConsumerState<ConfirmNameScreen> createState() => _ConfirmNameScreenState();
}

class _ConfirmNameScreenState extends ConsumerState<ConfirmNameScreen> {
  late final _name = TextEditingController(text: widget.suggested);
  bool _saving = false, _done = false;
  String? _message;
  ItemFailure _failure = ItemFailure.none;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _message = null;
      _failure = ItemFailure.none;
    });
    final r = await ref.read(certificatesProvider.notifier).confirmName(_name.text.trim());
    if (!mounted) return;
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    setState(() {
      _saving = false;
      if (r.ok) {
        _done = true;
      } else {
        final field = r.fields.values.isEmpty ? null : r.fields.values.first;
        _message = r.message ?? field;
        _failure = r.failure == ItemFailure.none ? ItemFailure.unreachable : (r.failure == ItemFailure.fields ? ItemFailure.refused : r.failure);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    final banner = failureBanner(_failure, message: _message, what: 'Not saved', done: 'saved');
    return Scaffold(
      backgroundColor: c.bg,
      body: SafeArea(
        child: Column(children: [
          OneTopBar(title: 'Certificate name', onBack: widget.onBack),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(pagePadding),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Text('Confirm the name for your certificates', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
                Padding(padding: const EdgeInsets.only(top: 4), child: Text('This is printed on every certificate, in capitals. Check the spelling: after you confirm it, only a Super Admin can change it.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted))),
                const SizedBox(height: pageGap),
                if (_done)
                  Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    const InfoBanner(title: 'Done', body: 'Name confirmed. It is printed on your certificates.'),
                    const SizedBox(height: pageGap),
                    OneButton('Back to certificates', kind: OneButtonKind.primary, onPressed: widget.onBack),
                  ])
                else
                  OneCard(
                    padding: 18,
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Padding(
                        padding: const EdgeInsets.only(bottom: 16),
                        child: OneField(label: 'Name on certificates', required: true, child: OneInput(controller: _name, invalid: _failure == ItemFailure.refused, semanticsLabel: 'Name on certificates')),
                      ),
                      OneButton(_saving ? 'Saving' : 'Confirm name', kind: OneButtonKind.primary, onPressed: _saving ? null : _save),
                      if (banner != null) ...[const SizedBox(height: 16), banner],
                    ]),
                  ),
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}
