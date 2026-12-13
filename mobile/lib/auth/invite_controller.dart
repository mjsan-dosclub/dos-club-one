import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'auth_controller.dart';
import 'auth_models.dart';

/// The token inside an invitation link, or null. Accepts `https://<server host>/invite/<token>` only (the link in the invitation email, DC-020).
String? inviteTokenFrom(Uri link, {required String host}) {
  if (link.scheme != 'https' || link.host != host) return null;
  final parts = link.pathSegments;
  if (parts.length != 2 || parts[0] != 'invite' || parts[1].isEmpty || parts[1].length > 200) return null;
  return parts[1];
}

class InviteState {
  const InviteState({this.token, this.preview});
  final String? token;
  final InvitePreview? preview; // set once the server has confirmed the link; M02 shows only then
  bool get ready => token != null && preview != null;
}

final inviteProvider = NotifierProvider<InviteController, InviteState>(InviteController.new);

class InviteController extends Notifier<InviteState> {
  @override
  InviteState build() => const InviteState();

  /// A link was opened. A link the server does not accept leaves the normal sign-in screen in place.
  Future<void> openLink(Uri link) async {
    final api = ref.read(apiProvider);
    final token = inviteTokenFrom(link, host: api.host);
    if (token == null) return;
    final preview = await api.invitePreview(token);
    state = preview == null ? const InviteState() : InviteState(token: token, preview: preview);
  }

  void close() => state = const InviteState();
}
