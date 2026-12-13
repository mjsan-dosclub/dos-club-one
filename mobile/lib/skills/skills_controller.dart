import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import 'skills_models.dart';

/// Null data means Skills is not open to this account yet (the first-time profile is not finished).
final skillsProvider = AsyncNotifierProvider<SkillsController, SkillsData?>(SkillsController.new);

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
}
