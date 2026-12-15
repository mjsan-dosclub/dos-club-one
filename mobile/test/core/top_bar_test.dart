import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:one/core/theme.dart';
import 'package:one/core/widgets.dart';

import '../support/fonts.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(loadAppFonts);

  testWidgets('TOP-1 a long title stays on one line with an ellipsis, with no overflow stripes (DC-350)', (t) async {
    t.view.physicalSize = const Size(360 * 3, 800 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    await t.pumpWidget(MaterialApp(theme: oneTheme(Brightness.light), home: Scaffold(body: OneTopBar(title: 'Update LLM application development with agents', onBack: () {}))));
    expect(t.takeException(), isNull);
    final text = t.widget<Text>(find.textContaining('Update LLM'));
    expect([text.maxLines, text.overflow], [1, TextOverflow.ellipsis]);
    expect(t.getSize(find.byType(OneTopBar)).height, 56);
  });

  testWidgets('TOP-2 a short title looks as before', (t) async {
    await t.pumpWidget(MaterialApp(theme: oneTheme(Brightness.light), home: Scaffold(body: OneTopBar(title: 'Skill levels', onBack: () {}))));
    expect(find.text('Skill levels'), findsOneWidget);
    expect(t.takeException(), isNull);
  });
}
