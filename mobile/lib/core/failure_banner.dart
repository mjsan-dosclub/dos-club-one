import 'package:material_ui/material_ui.dart';

import '../skills/tools_models.dart';
import 'widgets.dart';

/// What went wrong, why, and what the student can do, for every kind of failed change (DC-312, DC-313).
/// [what] is the title for a refusal or fault, "Not saved" or "Not deleted"; [done] the word in "Nothing was ...".
Widget? failureBanner(ItemFailure failure, {String? message, String what = 'Not saved', String done = 'saved'}) => switch (failure) {
      ItemFailure.none => null,
      ItemFailure.fields => const InfoBanner(danger: true, title: 'Not saved', body: 'Some details need fixing. Check the fields marked in red, then save again. Nothing was changed.'),
      ItemFailure.refused => InfoBanner(danger: true, title: what, body: '${message ?? 'The server did not accept it.'} Nothing was changed.'),
      ItemFailure.session => InfoBanner(danger: true, title: 'Your session ended', body: 'Nothing was $done. Sign in again, then try once more.'),
      ItemFailure.server => InfoBanner(danger: true, title: what, body: 'Something went wrong on our side. Nothing was changed. Try again in a moment. If it keeps happening, write to DOS Club.'),
      ItemFailure.unreachable => InfoBanner(danger: true, title: what, body: 'We could not reach DOS Club One. Nothing was changed. Check your connection, then try again.'),
    };
