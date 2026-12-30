import AuthenticationServices
import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  private let appleSignIn = AppleSignIn()

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let channel = FlutterMethodChannel(name: "one/apple_sign_in", binaryMessenger: engineBridge.applicationRegistrar.messenger())
    channel.setMethodCallHandler { [appleSignIn] call, result in
      guard call.method == "identityToken", let nonce = (call.arguments as? [String: Any])?["nonce"] as? String else {
        result(FlutterMethodNotImplemented)
        return
      }
      appleSignIn.start(nonce: nonce, result: result)
    }
  }
}

/// DC-372: shows Apple's sheet and hands the signed identity token to Flutter. Only the email is asked for.
final class AppleSignIn: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
  private var pending: FlutterResult?

  func start(nonce: String, result: @escaping FlutterResult) {
    pending?(nil)
    pending = result
    let request = ASAuthorizationAppleIDProvider().createRequest()
    request.requestedScopes = [.email]
    request.nonce = nonce
    let controller = ASAuthorizationController(authorizationRequests: [request])
    controller.delegate = self
    controller.presentationContextProvider = self
    controller.performRequests()
  }

  private func finish(_ value: Any?) {
    pending?(value)
    pending = nil
  }

  func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
    let data = (authorization.credential as? ASAuthorizationAppleIDCredential)?.identityToken
    finish(data.flatMap { String(data: $0, encoding: .utf8) })
  }

  func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
    finish(nil)
  }

  func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
    let windows = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
    return windows.first { $0.isKeyWindow } ?? windows.first ?? ASPresentationAnchor()
  }
}
