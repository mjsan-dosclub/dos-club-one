import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/one_api.dart';
import 'package:one/core/links.dart';
import 'package:one/core/tokens.dart';
import 'package:one/core/widgets.dart';
import 'package:one/renewal/id_card_picker.dart';
import 'package:one/renewal/renewal_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';
import 'package:one/renewal/in_app_renewal.dart';

/// Boards M26 to M28 (Renew), DC-298. Opened from Billing's Renew now.
void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  late FakeApi api;
  late FakeIdCardPicker picker;
  late List<Uri> opened;
  final jpg = PickedCard(name: 'meena-id-card.jpg', bytes: Uint8List.fromList([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]));

  Future<void> open(WidgetTester t, {ThemeMode mode = ThemeMode.light, void Function(FakeApi)? setup, PickedCard? card}) async {
    t.view.physicalSize = const Size(390 * 3, 4000 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    api = FakeApi();
    setup?.call(api);
    picker = FakeIdCardPicker(card);
    opened = [];
    await t.pumpWidget(ProviderScope(
      overrides: [
        inAppRenewalProvider.overrideWithValue(true),
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(MemoryStore()..token = 'tok-1'),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        idCardPickerProvider.overrideWithValue(picker),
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
    await t.tap(find.text('Billing').last);
    await t.pumpAndSettle();
    await t.tap(find.text('Renew now'));
    await t.pumpAndSettle();
  }

  // Leaves no payment timer running at the end of a test.
  Future<void> close(WidgetTester t) async {
    await t.pumpWidget(const SizedBox());
  }

  RenewalData copy(RenewalData d, {String? state, int? daysLeft, String? termKind, RenewalClaim? claim, RenewalQuote? quote, bool? canPay, String? renewedUntil}) => RenewalData(
        state: state ?? d.state, joinedOn: d.joinedOn, due: d.due, newLastDay: d.newLastDay, termKind: termKind ?? d.termKind, daysLeft: daysLeft ?? d.daysLeft, renewedUntil: renewedUntil ?? d.renewedUntil,
        passOutYear: d.passOutYear, yearOfStudy: d.yearOfStudy, yearOptions: d.yearOptions, claim: claim ?? d.claim, quote: quote ?? d.quote, canPay: canPay ?? d.canPay);

  testWidgets('M26 shows the board wording and the figures', (t) async {
    await open(t);
    for (final text in [
      'Renew', 'Renew your membership', 'Keep your sessions, certificates, Skills and Passport for another 52 weeks.', 'Your membership ends in 30 days', 'Renew by 15 Dec 2027 to keep access.', 'Your details for renewal', 'Year of study *', '2nd year',
      'You can pick 2nd year, 3rd year, 4th year or Passed out.', 'Passing-out year *', '2030', 'From your profile. It is locked at renewal so the price cannot be changed by mistake. Write to DOS Club if it is wrong.',
      'I am studying for a master\'s or another degree', 'MEMBERSHIP', 'DOS Club individual, 52 weeks', 'Member since', '15 Dec 2026', 'Renewal due', '15 Dec 2027', 'New term', '15 Dec 2027 to 14 Dec 2028',
      'Membership price, studying', 'Rs 1000', 'Payment gateway charge', '3% of the price, added on the payment page', 'Price, without GST', 'Continue to payment',
    ]) {
      expect(find.text(text, findRichText: true), findsWidgets, reason: text);
    }
    expect(find.textContaining('The total with the gateway charge is shown before you pay. You pay on the Open Source Friday website, then come back here.'), findsOneWidget);
    expect(find.textContaining('Available after your ID card is approved'), findsNothing);
    expect(find.text('Student ID card *', findRichText: true), findsNothing, reason: 'only after the master\'s box is ticked');
    expect(t.widget<Text>(find.text('Renew your membership')).style!.fontSize, 26);
    await close(t);
  });

  testWidgets('ticking the master\'s box shows the degree level and the drop zone; a JPG is sent with the level', (t) async {
    await open(t, card: jpg);
    await t.tap(find.text('I am studying for a master\'s or another degree'));
    await t.pumpAndSettle();
    for (final text in ['Degree level *', "Master's", 'Student ID card *', 'No file chosen', 'JPG only, up to 2 MB', 'Take photo', 'Choose from gallery', 'Only DOS Club staff see it. It is kept until your membership expires.']) {
      expect(find.text(text, findRichText: true), findsWidgets, reason: text);
    }
    await t.tap(find.text('Choose from gallery'));
    await t.pumpAndSettle();
    expect(picker.asked, [IdCardSource.gallery]);
    expect(api.cardsSent, ["Master's|meena-id-card.jpg|7"]);
    expect(find.text('meena-id-card.jpg'), findsOneWidget);
    await t.tap(find.text('Take photo'));
    await t.pumpAndSettle();
    expect(picker.asked.last, IdCardSource.camera);
    await close(t);
  });

  testWidgets('a picture that is not a JPG is refused on the phone with the web\'s words; the server\'s refusal is shown too', (t) async {
    await open(t, card: PickedCard(name: 'id.png', bytes: Uint8List.fromList([0x89, 0x50, 0x4e, 0x47])));
    await t.tap(find.text('I am studying for a master\'s or another degree'));
    await t.pumpAndSettle();
    await t.tap(find.text('Choose from gallery'));
    await t.pumpAndSettle();
    expect(find.text('The ID card must be a JPG.'), findsOneWidget);
    expect(api.cardsSent, isEmpty);
    picker.card = jpg;
    api.cardResult = const RenewalActionResult(ok: false, message: 'The ID card is larger than 2 MB. Send a smaller JPG.');
    await t.tap(find.text('Take photo'));
    await t.pumpAndSettle();
    expect(find.text('The ID card is larger than 2 MB. Send a smaller JPG.'), findsOneWidget);
    await close(t);
  });

  testWidgets('M27 under review: the card says so and Continue to payment is off', (t) async {
    await open(t, setup: (a) => a.renewalData = copy(a.renewalData!, claim: const RenewalClaim(status: 'UNDER_REVIEW', degreeLevel: "Master's", fileName: 'meena-id-card.jpg', reason: null), canPay: false, quote: const RenewalQuote(tier: 'MASTERS', price: 1000, gatewayPercent: 3)));
    for (final text in ['Under review'.toUpperCase(), 'Your ID card is being reviewed', 'We will email you and notify you when it is approved. You cannot pay yet.', 'meena-id-card.jpg', "Membership price, master's"]) {
      expect(find.text(text), findsWidgets, reason: text);
    }
    expect(find.textContaining('Available after your ID card is approved. The total with the gateway charge'), findsOneWidget);
    expect(t.widget<OneButton>(find.widgetWithText(OneButton, 'Continue to payment')).onPressed, isNull);
    await t.tap(find.text('I am studying for a master\'s or another degree'));
    await t.pumpAndSettle();
    expect(api.claimsWithdrawn, 1);
    await close(t);
  });

  testWidgets('M27 approved and not approved cards', (t) async {
    await open(t, setup: (a) => a.renewalData = copy(a.renewalData!, claim: const RenewalClaim(status: 'APPROVED', degreeLevel: "Master's", fileName: 'id.jpg', reason: null), quote: const RenewalQuote(tier: 'MASTERS', price: 1000, gatewayPercent: 3)));
    expect(find.text('Your ID card is approved'), findsOneWidget);
    expect(find.text('You can pay Rs 1000 for 52 weeks. The gateway charge is added on the payment page.'), findsOneWidget);
    expect(t.widget<OneButton>(find.widgetWithText(OneButton, 'Continue to payment')).onPressed, isNotNull);
    await close(t);
  });

  testWidgets('M27 not approved shows the reviewer\'s reason and Upload again', (t) async {
    await open(t, card: jpg, setup: (a) => a.renewalData = copy(a.renewalData!, canPay: false, claim: const RenewalClaim(status: 'NOT_APPROVED', degreeLevel: "Master's", fileName: 'id.jpg', reason: 'The photo is blurred')));
    expect(find.text('We could not accept your ID card'), findsOneWidget);
    expect(find.text('Reason: The photo is blurred. Upload a clear JPG, up to 2 MB.'), findsOneWidget);
    await t.tap(find.text('Upload again'));
    await t.pumpAndSettle();
    expect(api.cardsSent, hasLength(1));
    await close(t);
  });

  testWidgets('M27 price locked cards for a student who passed out', (t) async {
    await open(t, setup: (a) => a.renewalData = copy(a.renewalData!, quote: const RenewalQuote(tier: 'UNDER_1Y', price: 2500, gatewayPercent: 3)));
    expect(find.text('Price locked, passed out under 1 year'.toUpperCase()), findsOneWidget);
    expect(find.text('Your passing-out year, 2030, was less than a year ago, so the Rs 2500 price applies.'), findsOneWidget);
    expect(find.text('Membership price, passed out under 1 year'), findsOneWidget);
    await close(t);
  });

  testWidgets('M27 price locked over a year says it cannot be changed', (t) async {
    await open(t, setup: (a) => a.renewalData = copy(a.renewalData!, quote: const RenewalQuote(tier: 'OVER_1Y', price: 5000, gatewayPercent: 3)));
    expect(find.text('Your passing-out year, 2030, was more than a year ago, so the Rs 5000 price applies. The price cannot be changed.'), findsOneWidget);
    await close(t);
  });

  testWidgets('M27 already renewed shows only the card', (t) async {
    await open(t, setup: (a) => a.renewalData = copy(a.renewalData!, state: 'renewed', renewedUntil: '2028-12-14'));
    expect(find.text('ALREADY RENEWED'), findsOneWidget);
    expect(find.text('You are renewed until 14 Dec 2028'), findsOneWidget);
    expect(find.text('Nothing to do now.'), findsOneWidget);
    expect(find.text('Continue to payment'), findsNothing);
    await close(t);
  });

  testWidgets('M28 grace, seat not kept and ended cards come with Renew membership', (t) async {
    await open(t, setup: (a) => a.renewalData = copy(a.renewalData!, state: 'grace', termKind: 'grace', daysLeft: 7));
    expect(find.text('Your membership ended. 7 days of access left'), findsOneWidget);
    expect(find.text('Renew now to keep your sessions, certificates and Passport.'), findsOneWidget);
    expect(find.text('Your membership ends in 30 days'), findsNothing);
    expect(find.text('Renew membership'), findsOneWidget);
    await close(t);
  });

  testWidgets('M28 seat not kept', (t) async {
    await open(t, setup: (a) => a.renewalData = copy(a.renewalData!, state: 'seat_not_kept'));
    expect(find.text('Your account shows as expired'), findsOneWidget);
    expect(find.text('Your college did not keep your seat for the new year.'), findsOneWidget);
    await close(t);
  });

  testWidgets('M28 membership ended', (t) async {
    await open(t, setup: (a) => a.renewalData = copy(a.renewalData!, state: 'ended', termKind: 'ended'));
    expect(find.text('Your membership has ended'), findsOneWidget);
    expect(find.text('Your certificates stay downloadable. Renew to join sessions again.'), findsOneWidget);
    await close(t);
  });

  testWidgets('M28 Continue to payment opens the payment page, then Renewed with Go to Home', (t) async {
    await open(t);
    await t.tap(find.text('Continue to payment'));
    await t.pump();
    await t.pump();
    expect(api.paidYears, ['2nd year']);
    expect(opened.single.toString(), 'https://pay.example.test/renew?ref=r1');
    expect(find.text('We are confirming your payment'), findsOneWidget);
    expect(find.text('This usually takes under a minute. You can leave this screen.'), findsOneWidget);
    await t.pump(const Duration(seconds: 5));
    await t.pump();
    expect(find.text('You are renewed'), findsOneWidget);
    expect(find.text('Your new term is 15 Dec 2027 to 14 Dec 2028. A receipt is in Billing.'), findsOneWidget);
    await t.tap(find.text('Go to Home'));
    await t.pumpAndSettle();
    expect(find.text('Renew your membership'), findsNothing);
    await close(t);
  });

  testWidgets('M28 not paid and cancelled', (t) async {
    await open(t, setup: (a) => a.paymentStatuses = [const PaymentStatus(status: 'NOT_PAID', renewedUntil: null, termStart: null)]);
    await t.tap(find.text('Continue to payment'));
    await t.pump();
    await t.pump(const Duration(seconds: 5));
    await t.pump();
    expect(find.text('The payment did not go through'), findsOneWidget);
    expect(find.text('You were not charged. Try again when you are ready.'), findsOneWidget);
    await t.tap(find.text('Try again'));
    await t.pumpAndSettle();
    expect(find.text('Your details for renewal'), findsOneWidget);
    api.paymentStatuses = [const PaymentStatus(status: 'CANCELLED', renewedUntil: null, termStart: null)];
    await t.tap(find.text('Continue to payment'));
    await t.pump();
    await t.pump(const Duration(seconds: 5));
    await t.pump();
    expect(find.text('You cancelled the payment'), findsOneWidget);
    expect(find.text('Nothing was charged.'), findsOneWidget);
    await t.tap(find.text('Back to renewal'));
    await t.pumpAndSettle();
    expect(find.text('Your details for renewal'), findsOneWidget);
    await close(t);
  });

  testWidgets('a payment that could not start says so and nothing opens', (t) async {
    await open(t, setup: (a) => a.payStart = const PayStart(message: 'Renewal payment is not set up yet.'));
    await t.tap(find.text('Continue to payment'));
    await t.pumpAndSettle();
    expect(find.text('Renewal payment is not set up yet.'), findsOneWidget);
    expect(opened, isEmpty);
    await close(t);
  });

  testWidgets('a renewal that cannot be loaded shows the offline card; Back returns', (t) async {
    await open(t, setup: (a) => a.renewalError = const HomeUnavailable());
    expect(find.text('Try again'), findsOneWidget);
    await t.tap(find.bySemanticsLabel('Back'));
    await t.pumpAndSettle();
    expect(find.text('Billing'), findsWidgets);
    await close(t);
  });

  testWidgets('dark mode uses the dark tokens', (t) async {
    await open(t, mode: ThemeMode.dark);
    expect(t.widget<Text>(find.text('Keep your sessions, certificates, Skills and Passport for another 52 weeks.')).style!.color, OneColors.dark.muted);
    await close(t);
  });
}
