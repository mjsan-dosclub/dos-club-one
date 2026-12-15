import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'profile_models.dart';

final profileProvider = AsyncNotifierProvider<ProfileController, ProfileData>(ProfileController.new);

class ProfileController extends AsyncNotifier<ProfileData> {
  @override
  Future<ProfileData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).profile(token);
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

  /// Save changes. On success the screen shows what the server now holds.
  Future<ProfileSaveResult> save(ProfileEdit edit) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ProfileSaveResult(ok: false, unreachable: true);
    final r = await ref.read(apiProvider).saveProfile(token, edit);
    if (r.ok) await refresh();
    return r;
  }
}
