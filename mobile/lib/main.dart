import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app.dart';
import 'auth/auth_controller.dart';
import 'auth/one_api.dart';

/// The server address is given at build time: `flutter run --dart-define=API_BASE=http://10.0.2.2:3000`
/// (10.0.2.2 is the computer, seen from the Android emulator). There is no default, so a build can never point at a real server by accident.
const _apiBase = String.fromEnvironment('API_BASE');

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  assert(_apiBase.isNotEmpty, 'Run with --dart-define=API_BASE=<server address>');
  runApp(ProviderScope(
    overrides: [apiProvider.overrideWithValue(HttpOneApi(base: Uri.parse(_apiBase)))],
    child: const OneApp(),
  ));
}
