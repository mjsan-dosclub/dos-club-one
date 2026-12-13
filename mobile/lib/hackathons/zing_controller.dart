import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'zing_models.dart';

Future<T> _load<T>(Ref ref, Future<T> Function(OneApi api, String token) get) async {
  final token = await ref.read(sessionStoreProvider).read();
  if (token == null) throw const HomeUnauthorized();
  try {
    return await get(ref.read(apiProvider), token);
  } on HomeUnauthorized {
    Future.microtask(() => ref.read(authProvider.notifier).restore());
    rethrow;
  }
}

/// Board M21. The argument is the chosen event (null lets the server pick the first saved or picked one).
final teamProvider = FutureProvider.autoDispose.family<TeamData, String?>((ref, h) => _load(ref, (a, t) => a.team(t, h)));

/// Board M22.
final connectProvider = FutureProvider.autoDispose<ConnectData>((ref) => _load(ref, (a, t) => a.connect(t)));

/// Board M23.
final savedProvider = FutureProvider.autoDispose<SavedData>((ref) => _load(ref, (a, t) => a.savedHacks(t)));

/// Board M19.
final zingProfileProvider = FutureProvider.autoDispose<ZingProfileData>((ref) => _load(ref, (a, t) => a.zingProfile(t)));
