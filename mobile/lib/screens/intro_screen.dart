import 'package:material_ui/material_ui.dart';

import '../core/icons.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';

class IntroSlide {
  const IntroSlide(this.icon, this.title, this.body);
  final OneIconShape icon;
  final String title, body;
}

/// DRAFT slide text (DC-348, OQ-348): built from wording already on the boards and the sign-in page. The owner approves or changes it.
const introSlides = [
  IntroSlide(OneIconShape.calendar, 'Live every Friday', 'Open Source Friday at 7 PM IST. Learn from people who ship real software.'),
  IntroSlide(OneIconShape.certificate, 'Certificates and Passport', 'Every session you attend for 40 minutes or more earns a certificate. Your Passport keeps the record.'),
  IntroSlide(OneIconShape.bars, 'Map your skills to roles', 'Add what you learn. See how ready you are for the role you want.'),
  IntroSlide(OneIconShape.code, 'Find hackathons and teammates', 'Aha picks match hackathons to your interests. Find your team.'),
];

/// First-open intro (DC-348): shown once, before sign-in. No board yet; built from the shared parts.
class IntroScreen extends StatefulWidget {
  const IntroScreen({super.key, required this.onDone});
  final VoidCallback onDone;
  @override
  State<IntroScreen> createState() => _IntroScreenState();
}

class _IntroScreenState extends State<IntroScreen> {
  final _pages = PageController();
  int _page = 0;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  bool get _last => _page == introSlides.length - 1;

  void _next() {
    if (_last) {
      widget.onDone();
    } else {
      _pages.nextPage(duration: const Duration(milliseconds: 250), curve: Curves.easeOut);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 12, 24, 24),
          child: Column(children: [
            Align(
              alignment: Alignment.centerRight,
              child: Visibility(
                visible: !_last,
                maintainSize: true,
                maintainAnimation: true,
                maintainState: true,
                child: InkWell(
                  onTap: widget.onDone,
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(padding: const EdgeInsets.all(12), child: Text('Skip', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: c.muted))),
                ),
              ),
            ),
            Expanded(
              child: PageView(
                controller: _pages,
                onPageChanged: (i) => setState(() => _page = i),
                children: [
                  for (final s in introSlides)
                    Center(
                      child: SingleChildScrollView(
                        child: Column(mainAxisSize: MainAxisSize.min, children: [
                          Container(
                            width: 96,
                            height: 96,
                            decoration: BoxDecoration(color: c.greenWash, borderRadius: BorderRadius.circular(28)),
                            child: Center(child: OneIcon(s.icon, size: 44, color: c.green)),
                          ),
                          const SizedBox(height: 28),
                          Text(s.title, textAlign: TextAlign.center, style: TextStyle(fontSize: 24, fontWeight: FontWeight.w600, letterSpacing: -0.5, color: c.ink)),
                          const SizedBox(height: 10),
                          ConstrainedBox(
                            constraints: const BoxConstraints(maxWidth: 300),
                            child: Text(s.body, textAlign: TextAlign.center, style: TextStyle(fontSize: 14, height: 1.5, color: c.muted)),
                          ),
                        ]),
                      ),
                    ),
                ],
              ),
            ),
            Semantics(
              label: 'Step ${_page + 1} of ${introSlides.length}',
              child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                for (var i = 0; i < introSlides.length; i++)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    width: i == _page ? 22 : 8,
                    height: 8,
                    decoration: BoxDecoration(color: i == _page ? c.green : c.border, borderRadius: BorderRadius.circular(4)),
                  ),
              ]),
            ),
            const SizedBox(height: 24),
            OneButton(_last ? 'Get started' : 'Next', kind: OneButtonKind.primary, onPressed: _next),
          ]),
        ),
      ),
    );
  }
}
