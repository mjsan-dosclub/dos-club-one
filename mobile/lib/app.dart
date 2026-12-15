import 'core/theme_choice.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'dart:async';
import 'dart:ui' as ui;

import 'auth/auth_controller.dart';
import 'auth/invite_controller.dart';
import 'core/theme.dart';
import 'lock/lock_controller.dart';
import 'screens/registration_screen.dart';
import 'screens/blocked_screen.dart';
import 'screens/home_screen.dart';
import 'screens/invite_screen.dart';
import 'screens/loading_screen.dart';
import 'screens/lock_setup_screen.dart';
import 'screens/locked_screen.dart';
import 'screens/sign_in_screen.dart';
import 'screens/intro_screen.dart';
import 'screens/takeover_screen.dart';
import 'core/intro_seen.dart';

/// How long the splash (M35) stays before the loading screen (M36) may show. A proposal (OQ-262); tests set it to zero.
final splashDurationProvider = Provider<Duration>((ref) => const Duration(milliseconds: 1500));

/// Light, dark, or the phone's own setting (DC-263; the Appearance screen M37 comes with Settings).
class OneApp extends ConsumerStatefulWidget {
  const OneApp({super.key, this.themeMode = ThemeMode.system});
  final ThemeMode themeMode;
  @override
  ConsumerState<OneApp> createState() => _OneAppState();
}

class _OneAppState extends ConsumerState<OneApp> with WidgetsBindingObserver {
  bool _splashDone = false;
  Timer? _splashTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    final splash = ref.read(splashDurationProvider);
    if (splash == Duration.zero) {
      _splashDone = true;
    } else {
      _splashTimer = Timer(splash, () => setState(() => _splashDone = true));
    }
    Future.microtask(() {
      ref.read(lockProvider.notifier).load();
      ref.read(authProvider.notifier).restore();
      // A link that opened the app (invitation email): the platform hands it over as the first route.
      final first = Uri.tryParse(ui.PlatformDispatcher.instance.defaultRouteName);
      if (first != null && first.hasScheme) ref.read(inviteProvider.notifier).openLink(first);
    });
  }

  @override
  void dispose() {
    _splashTimer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  // A link opened while the app is running.
  @override
  Future<bool> didPushRouteInformation(RouteInformation routeInformation) async {
    ref.read(inviteProvider.notifier).openLink(routeInformation.uri);
    return true; // the app has no named routes: anything else is ignored, and the Navigator must not try it
  }

  // Only a real trip to the background counts; the phone's own fingerprint prompt only makes the app "inactive".
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final lock = ref.read(lockProvider.notifier);
    if (state == AppLifecycleState.paused || state == AppLifecycleState.hidden) lock.wentToBackground(DateTime.now());
    if (state == AppLifecycleState.resumed) lock.cameBack(DateTime.now());
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
    final lock = ref.watch(lockProvider);
    final invite = ref.watch(inviteProvider);
    final introSeen = ref.watch(introSeenProvider);
    // Signed out (by the student or by another device): the lock choice stays (DC-349). The fifth wrong try clears it in LockController.signInWithAccount.
    ref.listen(authProvider, (prev, next) {
      if (prev?.status == AuthStatus.signedIn && next.status != AuthStatus.signedIn) ref.read(lockProvider.notifier).signedOut();
      if (next.status == AuthStatus.signedIn) ref.read(inviteProvider.notifier).close(); // the invitation has been used
    });
    return MaterialApp(
      title: 'DOS Club One',
      debugShowCheckedModeBanner: false,
      theme: oneTheme(Brightness.light),
      darkTheme: oneTheme(Brightness.dark),
      themeMode: ref.watch(themeChoiceProvider) ?? widget.themeMode,
      home: !_splashDone
          ? const SplashScreen()
          : switch (auth.status) {
        AuthStatus.starting => const LoadingScreen(),
        AuthStatus.offline => LoadingScreen(offline: true, onRetry: ref.read(authProvider.notifier).restore),
        AuthStatus.signedOut => invite.ready
            ? const InviteScreen()
            : introSeen == null
                ? const LoadingScreen()
                : !introSeen
                    ? IntroScreen(onDone: ref.read(introSeenProvider.notifier).markSeen)
                    : const SignInScreen(),
        AuthStatus.signedIn => !lock.loaded
            ? const LoadingScreen()
            : lock.locked
                ? const LockedScreen()
                : auth.firstTime
                    ? RegistrationScreen(onDone: ref.read(authProvider.notifier).registrationDone, onBack: ref.read(authProvider.notifier).signOut)
                    : lock.needsOffer
                        ? const LockSetupScreen()
                        : const HomeScreen(),
        AuthStatus.takeover => const TakeoverScreen(),
        AuthStatus.replaced => const BlockedScreen(replaced: true),
        AuthStatus.blocked => const BlockedScreen(replaced: false),
      },
    );
  }
}
