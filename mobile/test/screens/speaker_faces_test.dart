import 'package:one/auth/auth_models.dart';
import 'package:one/auth/sign_in_speakers.dart';
import 'package:one/core/theme.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  // SPK-1: a photo is clipped to its own circle inside the 2 px ring. Clipping only to the ring cut it flat on four sides.
  testWidgets('SPK-1 speaker photos are full circles', (t) async {
    await t.pumpWidget(MaterialApp(
      theme: oneTheme(Brightness.light),
      home: const Scaffold(body: Center(child: SpeakerFaces(speakers: [SignInSpeaker(id: 1, name: 'Test Speaker', photo: 'https://example.test/a.jpg')]))),
    ));
    final clip = find.ancestor(of: find.byType(Image), matching: find.byType(ClipOval));
    expect(clip, findsOneWidget);
    expect(t.getSize(clip), const Size(40, 40));
    expect(t.getSize(find.byType(Image)), const Size(40, 40));
  });
}
