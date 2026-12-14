import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import '../skills/tools_models.dart' show ItemFailure, ItemSaveResult;
import 'hackathons_models.dart';
import 'zing_controller.dart';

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

  /// Save or unsave one hackathon (DC-330). The picks, the team match options and Saved and alerts are read again after a save; an ended session asks the app to check who is signed in.
  Future<ItemSaveResult> setSaved(String hackathonId, bool on) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    final r = await ref.read(apiProvider).saveHackathon(token, hackathonId: hackathonId, on: on);
    if (r.ok) {
      ref.invalidate(savedProvider);
      ref.invalidate(teamProvider);
      await refresh();
    }
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    return r;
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
