import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';

/// Opens the system browser and returns the link the server sends the browser to at the end (com.descienceosclub.one://auth?...).
abstract class BrowserSignIn {
  /// Null when the student closed the browser without finishing.
  Future<Uri?> run(Uri url);
}

const appScheme = 'com.descienceosclub.one'; // DC-267

class SystemBrowserSignIn implements BrowserSignIn {
  @override
  Future<Uri?> run(Uri url) async {
    try {
      final result = await FlutterWebAuth2.authenticate(url: url.toString(), callbackUrlScheme: appScheme);
      return Uri.parse(result);
    } on Exception {
      return null; // closed by the student (the plugin reports this as an exception)
    }
  }
}
