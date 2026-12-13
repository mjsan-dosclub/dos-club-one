import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'notifications_models.dart';

final notificationsProvider = AsyncNotifierProvider<NotificationsController, NotesData>(NotificationsController.new);

/// The bell was tapped: Home listens and opens Notifications (board M13). Each tap counts up.
final bellTapProvider = NotifierProvider<BellTap, int>(BellTap.new);

class BellTap extends Notifier<int> {
  @override
  int build() => 0;
  void tap() => state++;
}

class NotificationsController extends AsyncNotifier<NotesData> {
  @override
  Future<NotesData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).notifications(token);
    } on HomeUnauthorized {
      Future.microtask(() => ref.read(authProvider.notifier).restore());
      rethrow;
    }
  }

  Future<void> refresh() async {
    ref.invalidateSelf();
    try {
      await future;
    } on Object {
      // the error is in `state`; the screen shows it
    }
  }

  /// Clear all (the web's action). Answers false when it did not work, so the screen can say so.
  Future<bool> clearAll() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return false;
    final ok = await ref.read(apiProvider).clearNotifications(token);
    if (ok) state = const AsyncData(NotesData(count: 0, items: []));
    return ok;
  }
}
