import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';
import '../auth/one_api.dart';
import '../core/links.dart';
import 'certificates_models.dart';

final certificatesProvider = AsyncNotifierProvider<CertificatesController, CertificatesData>(CertificatesController.new);

class CertificatesController extends AsyncNotifier<CertificatesData> {
  @override
  Future<CertificatesData> build() async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) throw const HomeUnauthorized();
    try {
      return await ref.read(apiProvider).certificates(token);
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

  /// PDF or PNG: asks the server for a five-minute address and opens it in the phone's browser, which downloads the file. False when it could not.
  Future<bool> download(String id, String kind) async {
    final token = await ref.read(sessionStoreProvider).read();
    if (token == null) return false;
    final url = await ref.read(apiProvider).certificateLink(token, id, kind);
    if (url == null) return false;
    return ref.read(linkOpenerProvider)(url);
  }
}
