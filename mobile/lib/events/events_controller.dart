import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import '../home/home_controller.dart';
import 'events_models.dart';

Future<String> _token(Ref ref) async {
  final token = await ref.read(sessionStoreProvider).read();
  if (token == null) throw const HomeUnauthorized();
  return token;
}

/// A session ended on the server (signed in elsewhere, chapter blocked): ask why, so the right screen shows.
Never _ended(Ref ref) {
  Future.microtask(() => ref.read(authProvider.notifier).restore());
  throw const HomeUnauthorized();
}

final eventsProvider = AsyncNotifierProvider<EventsController, List<EventRow>>(EventsController.new);

class EventsController extends AsyncNotifier<List<EventRow>> {
  @override
  Future<List<EventRow>> build() async {
    final token = await _token(ref);
    try {
      return await ref.read(apiProvider).events(token);
    } on HomeUnauthorized {
      _ended(ref);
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

final eventDetailProvider = FutureProvider.autoDispose.family<EventDetail?, int>((ref, id) async {
  final token = await _token(ref);
  try {
    return await ref.read(apiProvider).eventDetail(token, id);
  } on HomeUnauthorized {
    _ended(ref);
  }
});

/// One tap on Register. True when the server registered the student (or already had).
Future<bool> registerForEvent(WidgetRef ref, int id) async {
  final token = await ref.read(sessionStoreProvider).read();
  if (token == null) return false;
  final ok = await ref.read(apiProvider).registerEvent(token, id);
  if (ok) {
    ref.invalidate(eventDetailProvider(id));
    ref.invalidate(eventsProvider);
    ref.invalidate(homeProvider);
  }
  return ok;
}
