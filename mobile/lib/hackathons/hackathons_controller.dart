import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'hackathons_models.dart';

final hackathonsProvider = AsyncNotifierProvider<HackathonsController, HackathonsData>(HackathonsController.new);

class HackathonsController extends AsyncNotifier<HackathonsData> {
  @override
  Future<HackathonsData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).hackathons(token);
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
}

/// Null when the event is no longer listed (board M24 "Not found").
final hackathonDetailProvider = FutureProvider.autoDispose.family<HackDetail?, String>((ref, id) async {
  final token = await ref.read(sessionStoreProvider).read();
  if (token == null) throw const HomeUnauthorized();
  try {
    return await ref.read(apiProvider).hackathon(token, id);
  } on HomeUnauthorized {
    Future.microtask(() => ref.read(authProvider.notifier).restore());
    rethrow;
  }
});
