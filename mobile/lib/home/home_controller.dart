import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'home_models.dart';

final homeProvider = AsyncNotifierProvider<HomeController, HomeData>(HomeController.new);

class HomeController extends AsyncNotifier<HomeData> {
  @override
  Future<HomeData> build() => _load();

  Future<HomeData> _load() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).home(token);
    } on HomeUnauthorized {
      // The session ended (signed in elsewhere, chapter blocked): ask the server why, so the right screen shows.
      Future.microtask(() => ref.read(authProvider.notifier).restore());
      rethrow;
    }
  }

  /// Pull to refresh, "Try again", and coming back to the app.
  Future<void> refresh() async {
    ref.invalidateSelf(); // the old data stays on screen while the new data loads
    try {
      await future;
    } on Object {
      // the error is in `state`; the screen shows it
    }
  }
}
