import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/lock/lock_prefs.dart';
import 'package:one/screens/lock_setup_screen.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

/// Fidelity checks (CLAUDE.md section 10) for the entry boards M02 (Seat invite), M04 (Access stopped), M05 (Signed in elsewhere),
/// M06 (App lock setup) and M07 (App locked): values copied from the board HTML. M03 (First-time registration) is not built in the app.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  final c = OneColors.light;

  TextStyle style(WidgetTester t, String text, {int at = 0}) => t.widget<Text>(find.text(text).at(at)).style!;

  Future<void> open(WidgetTester t, {Map<String, String> reply = const {}, MemoryStore? store, MemoryLockStore? lock}) async {
    t.view.physicalSize = const Size(390 * 3, 2400);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(ProviderScope(
      overrides: [
        apiProvider.overrideWithValue(FakeApi()),
        sessionStoreProvider.overrideWithValue(store ?? MemoryStore()),
        browserProvider.overrideWithValue(FakeBrowser(() => reply)),
        ...lockOverrides(store: lock),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    ));
    await t.pumpAndSettle();
  }

  testWidgets('M02 Seat invite', (t) async {
    await open(t);
    await t.binding.handlePushRoute('https://one.example.test/invite/good-invite');
    await t.pumpAndSettle();
    final eyebrow = style(t, 'SEAT INVITE');
    expect([eyebrow.fontSize, eyebrow.color, eyebrow.letterSpacing], [10.5, c.muted, 1.05]);
    final sub = style(t, 'has reserved a seat for you');
    expect([sub.fontSize, sub.fontWeight, sub.color], [18, FontWeight.w500, c.muted]);
    final body = style(t, 'This link works once and only for the email your college registered. Sign in with that account to claim your seat.');
    expect([body.fontSize, body.height, body.color], [14, 1.5, c.muted]);
    expect([style(t, '© 2026 Descience Open Source Club').fontSize, style(t, '© 2026 Descience Open Source Club').color], [12, c.muted]);
  });

  testWidgets('M04 Access stopped', (t) async {
    await open(t, reply: {'status': 'not_enrolled'});
    await t.tap(find.text('Continue with Google'));
    await t.pumpAndSettle();
    final ttl = style(t, 'Your email is not on a roster');
    expect([ttl.fontSize, ttl.fontWeight, ttl.height], [17, FontWeight.w600, 1.3]);
    final body = t.widget<Text>(find.textContaining('We could not find')).style!;
    expect([body.fontSize, body.height, body.color], [13.5, 1.5, c.muted]);
    expect(t.widgetList<OneCard>(find.byType(OneCard)).first.padding, 18);
    expect(t.getSize(find.widgetWithText(OneButton, 'Join on OSF')).height, greaterThanOrEqualTo(46));
    final help = style(t, 'Need help? info@descienceosclub.com');
    expect([help.fontSize, help.color], [12.5, c.muted]);
    // title to body is 4, as the board
    final gap = t.getTopLeft(find.textContaining('We could not find')).dy - t.getBottomLeft(find.text('Your email is not on a roster')).dy;
    expect(gap, 4);
  });

  testWidgets('M05 Signed in elsewhere', (t) async {
    await open(t, reply: {'status': 'other_device', 'code': 'good', 'device': 'Chrome on Windows'});
    await t.tap(find.text('Continue with Google'));
    await t.pumpAndSettle();
    final ttl = style(t, 'You are signed in on another device');
    expect([ttl.fontSize, ttl.fontWeight], [20, FontWeight.w600]);
    final body = style(t, 'Your account can be active on one device at a time. If you continue here, the other device is signed out right away.');
    expect([body.fontSize, body.height, body.color], [14, 1.5, c.muted]);
    expect(t.widgetList<OneCard>(find.byType(OneCard)).first.padding, 20);
    final name = style(t, 'Chrome on Windows');
    expect([name.fontSize, name.fontWeight], [14, FontWeight.w600]);
    final box = t.widget<Container>(find.ancestor(of: find.text('Chrome on Windows'), matching: find.byType(Container)).first);
    expect(box.padding, const EdgeInsets.symmetric(horizontal: 14, vertical: 12));
    expect((box.decoration as BoxDecoration).color, c.bg);
    expect((box.decoration as BoxDecoration).borderRadius, BorderRadius.circular(12));
    final foot = style(t, 'Sharing one account between people is against the terms and is flagged for review.');
    expect([foot.fontSize, foot.height, foot.color], [12.5, 1.5, c.muted]);
    final gap = t.getTopLeft(find.widgetWithText(OneButton, 'Cancel')).dy - t.getBottomLeft(find.widgetWithText(OneButton, 'Continue here')).dy;
    expect(gap, 10);
  });

  testWidgets('M06 App lock setup', (t) async {
    await open(t, store: MemoryStore()..token = 'tok-1', lock: MemoryLockStore(const LockPrefs()));
    expect(find.byType(LockSetupScreen), findsOneWidget);
    final h = style(t, 'Lock DOS Club One');
    expect([h.fontSize, h.fontWeight, h.letterSpacing], [26, FontWeight.w600, -0.52]);
    final sub = style(t, 'Open the app with your fingerprint, face or phone passcode. Your sign-in stays the same as the web.');
    expect([sub.fontSize, sub.height, sub.color], [13.5, 1.5, c.muted]);
    final row = style(t, 'Unlock with fingerprint or face');
    expect([row.fontSize, row.fontWeight], [14.5, FontWeight.w500]);
    final hint = style(t, 'Uses what you set up on your phone. DOS Club never sees or stores it.');
    expect([hint.fontSize, hint.height, hint.color], [12.5, 1.4, c.muted]);
    final sw = t.getSize(find.byType(OneSwitch).first);
    expect([sw.width, sw.height], [46, 28]);
    final disc = t.getSize(find.byWidgetPredicate((w) => w is Container && w.constraints?.maxWidth == 96 && w.constraints?.maxHeight == 96).first);
    expect([disc.width, disc.height], [96, 96]);
    expect([style(t, 'You can change this later in Settings.').fontSize, style(t, 'You can change this later in Settings.').color], [12.5, c.muted]);
  });

  testWidgets('M07 App locked', (t) async {
    await open(t, store: MemoryStore()..token = 'tok-1', lock: MemoryLockStore(const LockPrefs(enabled: true)));
    final ttl = style(t, 'DOS Club One is locked');
    expect([ttl.fontSize, ttl.fontWeight, ttl.letterSpacing], [24, FontWeight.w600, -0.48]);
    final sub = t.widget<Text>(find.textContaining('Use your fingerprint or face to open it')).style!;
    expect([sub.fontSize, sub.height, sub.color], [14, 1.5, c.muted]);
    final disc = t.getSize(find.byWidgetPredicate((w) => w is Container && w.decoration is BoxDecoration && (w.decoration as BoxDecoration).shape == BoxShape.circle && w.constraints?.maxWidth == 84).first);
    expect([disc.width, disc.height], [84, 104]); // 84 round, plus the board's 10 margin above and below
    expect(t.getSize(find.widgetWithText(OneButton, 'Unlock with fingerprint or face')).height, greaterThanOrEqualTo(46));
  });
}
