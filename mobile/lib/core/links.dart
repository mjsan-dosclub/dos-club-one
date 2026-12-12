import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

/// Addresses the app opens outside itself (DC-278, OQ-255, OQ-257).
/// The contact address is a test address until the owner gives the real one.
class OneLinks {
  static final joinOsf = Uri.parse('https://osf.descienceosclub.com');
  static final privacy = Uri.parse('https://osf.descienceosclub.com/privacy-policy');
  static const contactEmail = 'mohan@touchmarkdes.com';
  static final contact = Uri(scheme: 'mailto', path: contactEmail);
}

/// Opens an address in the phone's browser or mail app. Replaced by a fake in tests.
typedef LinkOpener = Future<bool> Function(Uri uri);

final linkOpenerProvider = Provider<LinkOpener>((ref) => (uri) => launchUrl(uri, mode: LaunchMode.externalApplication));
