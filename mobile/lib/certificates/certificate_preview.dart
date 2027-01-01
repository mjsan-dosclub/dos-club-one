import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../auth/auth_controller.dart';

/// Certificate pictures kept on the phone (DC-381), so each is downloaded once. They sit in the app's own temporary folder,
/// which the system may empty; a missing or unreadable file is simply downloaded again.
class PreviewStore {
  PreviewStore(this.dir);
  final Directory dir;

  File _file(String id) => File('${dir.path}/${id.replaceAll(RegExp('[^A-Za-z0-9-]'), '')}.png');

  Uint8List? read(String id) {
    try {
      final f = _file(id);
      return f.existsSync() ? f.readAsBytesSync() : null;
    } on FileSystemException {
      return null;
    }
  }

  void write(String id, Uint8List bytes) {
    try {
      dir.createSync(recursive: true);
      _file(id).writeAsBytesSync(bytes);
    } on FileSystemException {
      // not kept; the picture is still shown
    }
  }

  void remove(String id) {
    try {
      final f = _file(id);
      if (f.existsSync()) f.deleteSync();
    } on FileSystemException {
      // the old picture stays until the system empties the folder
    }
  }
}

final previewStoreProvider = Provider<PreviewStore>((ref) => PreviewStore(Directory('${Directory.systemTemp.path}/certificates')));

/// The PNG of one of the student's own certificates; null when it could not be fetched.
final certificatePreviewProvider = FutureProvider.autoDispose.family<Uint8List?, String>((ref, id) async {
  final store = ref.read(previewStoreProvider);
  final kept = store.read(id);
  if (kept != null) return kept;
  final token = await ref.read(sessionStoreProvider).read();
  if (token == null) return null;
  final bytes = await ref.read(apiProvider).certificatePreview(token, id);
  if (bytes != null) store.write(id, bytes);
  return bytes;
});
