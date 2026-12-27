import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/billing/billing_models.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/home/home_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';
import 'package:one/renewal/in_app_renewal.dart';

/// Board M29 (Billing), DC-295.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late List<Uri> opened;

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, void Function(FakeApi)? setup, bool renewal = true}) async {
    t.view.physicalSize = const Size(390 * 3, 2000 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = FakeApi();
    setup?.call(api);
    opened = [];
    await t.pumpWidget(ProviderScope(
      overrides: [
        inAppRenewalProvider.overrideWithValue(renewal),
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        linkOpenerProvider.overrideWithValue((u) async {
          opened.add(u);
          return true;
        }),
        ...lockOverrides(),
      ],
      child: OneApp(themeMode: mode),
    ));
    await t.pumpAndSettle();
    await t.tap(find.text('More'));
    await t.pumpAndSettle();
    if (find.text('Billing').evaluate().isNotEmpty) {
      await t.tap(find.text('Billing').last);
      await t.pumpAndSettle();
    }
  }

  BillingData copy(BillingData b, {String? state, bool? open, String? renewedUntil, List<BillingPayment>? history, String? status}) => BillingData(
        status: status ?? b.status, start: b.start, lastDay: b.lastDay, due: b.due, state: state ?? b.state, renewedUntil: renewedUntil ?? b.renewedUntil, price: b.price, priceOn: b.priceOn,
        gatewayPercent: b.gatewayPercent, idCardApprovedOn: b.idCardApprovedOn, open: open ?? b.open, opensOn: b.opensOn, renewUrl: b.renewUrl, history: history ?? b.history);

  testWidgets('M29 shows the board wording, the figures and the payment history', (t) async {
    await open(t);
    for (final text in ['Billing', 'Your membership and payments.', 'YOUR MEMBERSHIP', 'DOS Club individual, 52 weeks', 'Active', 'Term', '15 Dec 2026 to 14 Dec 2027', 'Renewal due', '15 Dec 2027', 'Renewal price', 'Rs 1000, without GST', 'Payment gateway charge', '3% of the price, added on the payment page', 'Student ID card', 'Approved on 2 Dec 2026', 'Renew now', 'Payment history', 'Membership, 52 weeks', 'Paid', '15 Dec 2026 · Rs 1000', 'Receipt', 'Renewal, 52 weeks', 'Pending', 'Failed']) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.textContaining('Payments are made on the Open Source Friday website.'), findsOneWidget);
    expect(t.widget<Text>(find.text('More').last).style!.color, OneColors.light.green);
    expect(t.widget<Text>(find.text('Billing').last).style!.fontSize, 26);
  });

  testWidgets('Renew now opens the Renew screen; Receipt asks for a link and opens it', (t) async {
    await open(t);
    await t.tap(find.text('Renew now'));
    await t.pumpAndSettle();
    expect(find.text('Renew your membership'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    await t.tap(find.text('Receipt'));
    await t.pumpAndSettle();
    expect(api.receiptAsked, ['p1']);
    expect(opened.last.toString(), contains('/api/mobile/receipt-file'));
    expect(find.text('Receipt'), findsOneWidget, reason: 'only the paid payment has a receipt');
  });

  testWidgets('before renewal opens, the button is off and says when it opens', (t) async {
    await open(t, setup: (a) => a.billingData = copy(a.billingData!, open: false));
    expect(find.text('Renewal opens on 15 Nov 2027'), findsOneWidget);
    expect(t.widget<OneButton>(find.widgetWithText(OneButton, 'Renew now')).onPressed, isNull);
  });

  testWidgets('PAY-1 the store app offers no renewal from Billing, open or not', (t) async {
    await open(t, renewal: false);
    expect(find.text('Renew now'), findsNothing);
    expect(find.text('Receipt'), findsOneWidget);
    expect(find.text('Renewal price'), findsNothing);
    expect(find.text('Payment gateway charge'), findsNothing);
    expect(find.textContaining('payment page'), findsNothing);
    expect(find.text('Renewal due'), findsOneWidget);
    await t.pumpWidget(const SizedBox());
    await open(t, renewal: false, setup: (a) => a.billingData = copy(a.billingData!, open: false));
    expect(find.text('Renewal opens on 15 Nov 2027'), findsOneWidget);
    expect(find.text('Renew now'), findsNothing);
  });

  testWidgets('once renewed the page says there is nothing to pay', (t) async {
    await open(t, setup: (a) => a.billingData = copy(a.billingData!, state: 'renewed', renewedUntil: '2028-12-14'));
    expect(find.text('You are renewed until 14 Dec 2028. Nothing to pay now.'), findsOneWidget);
    expect(find.text('Renew now'), findsNothing);
  });

  testWidgets('grace shows the amber Grace period chip; no payments shows the empty line', (t) async {
    await open(t, setup: (a) => a.billingData = copy(a.billingData!, status: 'grace', history: const []));
    expect(find.text('Grace period'), findsOneWidget);
    expect(find.text('No payments yet. Your renewals appear here.'), findsOneWidget);
  });

  testWidgets('a student whose college pays has no Billing row in More', (t) async {
    await open(t, setup: (a) => a.homeData = HomeData(name: 'Meena Test', chapter: const HomeChapter(name: 'Sample College', validUntil: null, week: 3, graceDaysLeft: null), next: null, certificatesReady: 0, recent: const [], hasBilling: false));
    expect(find.text('Billing'), findsNothing);
    expect(find.text('My profile'), findsOneWidget);
  });

  testWidgets('Billing that cannot be loaded shows the offline card; Back returns to More', (t) async {
    await open(t, setup: (a) => a.billingError = const HomeUnavailable());
    expect(find.text('Try again'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Sign out'), findsOneWidget);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Your membership and payments.')).style!.color, OneColors.dark.muted);
  });
}
