import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';

enum IdCardSource { camera, gallery }

/// A chosen picture: its file name and bytes.
class PickedCard {
  const PickedCard({required this.name, required this.bytes});
  final String name;
  final Uint8List bytes;
}

/// Take photo / Choose from gallery (board M26). Replaced by a fake in tests.
abstract class IdCardPicker {
  Future<PickedCard?> pick(IdCardSource source);
}

class ImagePickerCard implements IdCardPicker {
  @override
  Future<PickedCard?> pick(IdCardSource source) async {
    // A smaller picture keeps a phone photo under the 2 MB limit.
    final f = await ImagePicker().pickImage(source: source == IdCardSource.camera ? ImageSource.camera : ImageSource.gallery, maxWidth: 1600, imageQuality: 85);
    if (f == null) return null;
    return PickedCard(name: f.name, bytes: await f.readAsBytes());
  }
}

final idCardPickerProvider = Provider<IdCardPicker>((_) => ImagePickerCard());
