import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/app.dart';
import 'package:one/auth/apple_sign_in.dart';
import 'package:one/auth/auth_controller.dart';
import 'package:one/auth/auth_models.dart';

import '../support/fakes.dart';
import '../support/fonts.dart';

class FakeApple implements AppleSignIn {
  FakeApple({this.available = true, this.token = 'apple-token'});
  @override
  final bool available;
  final String? token;
  String? nonce;
  @override
  Future<String?> identityToken(String nonce) async {
    this.nonce = nonce;
    return token;
  }
}

Widget app(FakeApi api, MemoryStore store, FakeApple apple) => ProviderScope(
      overrides: [
        ...lockOverrides(),
        apiProvider.overrideWithValue(api),
        sessionStoreProvider.overrideWithValue(store),
        browserProvider.overrideWithValue(FakeBrowser(() => {})),
        appleSignInProvider.overrideWithValue(apple),
      ],
      child: const OneApp(themeMode: ThemeMode.light),
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);
  late FakeApi api;
  late MemoryStore store;
  setUp(() {
    api = FakeApi();
    store = MemoryStore();
  });
  void phone(WidgetTester t, {double height = 844}) {
    t.view.physicalSize = Size(390 * 3, height * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
  }

  // APL-3 (DC-372): iPhone only, a full-width button above the other three.
  testWidgets('APL-3 iPhone shows Sign in with Apple full width above the three, also on a small phone', (t) async {
    for (final h in [844.0, 667.0, 640.0, 568.0]) {
      phone(t, height: h);
      await t.pumpWidget(const SizedBox());
      api.speakers = const [SignInSpeaker(id: 1, name: 'Ms Test Speaker')];
      await t.pumpWidget(app(api, store, FakeApple()));
      await t.pumpAndSettle();
      final apple = find.ancestor(of: find.text('Sign in with Apple'), matching: find.byType(Material)).first;
      final google = find.ancestor(of: find.text('Google'), matching: find.byType(Material)).first;
      expect(t.getSize(apple), const Size(358, 48));
      expect(t.getTopLeft(google).dy - t.getBottomLeft(apple).dy, 8);
      expect(t.takeException(), isNull, reason: 'no overflow at height $h');
    }
  });

  testWidgets('APL-4 Android shows no Apple button', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeApple(available: false)));
    await t.pumpAndSettle();
    expect(find.text('Sign in with Apple'), findsNothing);
    expect(find.text('Google'), findsOneWidget);
  });

  testWidgets('APL-5 a good Apple answer signs in; the nonce is the PKCE challenge the server gets', (t) async {
    phone(t);
    final apple = FakeApple();
    api.appleReply = {'status': 'ok', 'code': 'good'};
    await t.pumpWidget(app(api, store, apple));
    await t.pumpAndSettle();
    await t.tap(find.text('Sign in with Apple'));
    await t.pumpAndSettle();
    expect(api.appleToken, 'apple-token');
    expect(api.lastChallenge, apple.nonce);
    expect(store.token, api.grant!.token);
  });

  testWidgets('APL-6 closing the Apple sheet stays quietly; a refused token shows the problem', (t) async {
    phone(t);
    await t.pumpWidget(app(api, store, FakeApple(token: null)));
    await t.pumpAndSettle();
    await t.tap(find.text('Sign in with Apple'));
    await t.pumpAndSettle();
    expect(api.appleToken, isNull);
    expect(find.text('We could not sign you in'), findsNothing);
    await t.pumpWidget(const SizedBox());
    await t.pumpWidget(app(api, store, FakeApple()));
    await t.pumpAndSettle();
    await t.tap(find.text('Sign in with Apple'));
    await t.pumpAndSettle();
    expect(find.text('We could not sign you in'), findsOneWidget);
  });
}
