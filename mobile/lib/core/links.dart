import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

/// Addresses the app opens outside itself (DC-278, OQ-255, OQ-257).
/// The contact address is the help address shown on the web boards (DC-280).
class OneLinks {
  static final joinOsf = Uri.parse('https://osf.descienceosclub.com');
  static final privacy = Uri.parse('https://osf.descienceosclub.com/privacy-policy');
  static final terms = Uri.parse('https://osf.descienceosclub.com/terms-of-service');
  static final conduct = Uri.parse('https://osf.descienceosclub.com/code-of-conduct');
  static final requestData = Uri.parse('https://osf.descienceosclub.com/request-data');
  static const contactEmail = 'info@descienceosclub.com';
  static final contact = Uri(scheme: 'mailto', path: contactEmail);

  /// Account deletion and data requests are made by email (DC-368). Encoded by hand: `queryParameters` would turn spaces into "+".
  static final deleteAccountMail = _mail('Delete my account');
  static final requestDataMail = _mail('Request my data');
  static Uri _mail(String subject) => Uri(scheme: 'mailto', path: contactEmail, query: 'subject=${Uri.encodeComponent(subject)}');
}

/// Opens an address in the phone's browser or mail app. Replaced by a fake in tests.
typedef LinkOpener = Future<bool> Function(Uri uri);

/// Only a secure web address with a host, or a mail address, may leave the app. Addresses come from the server and from other
/// members, so anything else (another app's address, a phone or text link, a file, a name and password in the address) is refused.
bool isOpenableLink(Uri uri) {
  if (uri.scheme == 'mailto') return uri.path.isNotEmpty;
  return uri.scheme == 'https' && uri.host.isNotEmpty && uri.userInfo.isEmpty;
}

/// The opener the app uses: checks the address, then hands it to [launch]. A refused address starts nothing and answers false.
LinkOpener realLinkOpener(Future<bool> Function(Uri uri) launch) => (uri) async => isOpenableLink(uri) ? launch(uri) : false;

final linkOpenerProvider = Provider<LinkOpener>((ref) => realLinkOpener((uri) => launchUrl(uri, mode: LaunchMode.externalApplication)));
