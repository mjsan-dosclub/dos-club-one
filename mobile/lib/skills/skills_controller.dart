import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'skills_models.dart';
import 'tools_models.dart' show ItemFailure, ItemSaveResult;

/// Null data means Skills is not open to this account yet (the first-time profile is not finished).
final skillsProvider = AsyncNotifierProvider<SkillsController, SkillsData?>(SkillsController.new);

/// A line shown at the top of Career plan after a skill level was saved on its own screen (DC-350). Cleared when another screen is opened.
final skillsNoticeProvider = NotifierProvider<SkillsNotice, String?>(SkillsNotice.new);

class SkillsNotice extends Notifier<String?> {
  @override
  String? build() => null;
  void set(String? v) => state = v;
}

class SkillsController extends AsyncNotifier<SkillsData?> {
  @override
  Future<SkillsData?> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).skills(token);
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

  /// Saves the student's own level for one skill from the career plan (DC-325), through the Skills-with-levels route. An ended session asks the app to check who is signed in.
  Future<ItemSaveResult> saveLevel(String code, int level) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return const ItemSaveResult(ok: false, failure: ItemFailure.session);
    final r = await ref.read(apiProvider).saveSkillLevel(token, code: code, level: level);
    if (r.failure == ItemFailure.session) Future.microtask(() => ref.read(authProvider.notifier).restore());
    return r;
  }
}
