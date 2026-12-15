import 'package:local_auth/local_auth.dart';

enum DeviceAuthResult { success, failed, canceled, unavailable }

/// The phone's own fingerprint, face or passcode check. DOS Club never sees or stores any of it.
abstract class DeviceAuth {
  /// True when the phone has a fingerprint, face or passcode set up.
  Future<bool> isSupported();

  /// [biometricOnly] true: fingerprint or face only. False: the phone may also offer its passcode.
  Future<DeviceAuthResult> authenticate({required bool biometricOnly, required String reason});
}

class LocalDeviceAuth implements DeviceAuth {
  final _auth = LocalAuthentication();

  @override
  Future<bool> isSupported() async {
    try {
      return await _auth.isDeviceSupported();
    } catch (_) {
      return false;
    }
  }

  @override
  Future<DeviceAuthResult> authenticate({required bool biometricOnly, required String reason}) async {
    try {
      final ok = await _auth.authenticate(localizedReason: reason, biometricOnly: biometricOnly);
      return ok ? DeviceAuthResult.success : DeviceAuthResult.failed;
    } on LocalAuthException catch (e) {
      return switch (e.code) {
        LocalAuthExceptionCode.userCanceled || LocalAuthExceptionCode.systemCanceled || LocalAuthExceptionCode.userRequestedFallback || LocalAuthExceptionCode.authInProgress => DeviceAuthResult.canceled,
        LocalAuthExceptionCode.noCredentialsSet || LocalAuthExceptionCode.noBiometricsEnrolled || LocalAuthExceptionCode.noBiometricHardware || LocalAuthExceptionCode.uiUnavailable => DeviceAuthResult.unavailable,
        _ => DeviceAuthResult.failed,
      };
    }
  }
}
