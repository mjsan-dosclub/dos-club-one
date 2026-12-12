import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'auth/auth_controller.dart';
import 'core/theme.dart';
import 'lock/lock_controller.dart';
import 'screens/blocked_screen.dart';
import 'screens/home_screen.dart';
import 'screens/loading_screen.dart';
import 'screens/lock_setup_screen.dart';
import 'screens/locked_screen.dart';
import 'screens/sign_in_screen.dart';
import 'screens/takeover_screen.dart';

/// Light, dark, or the phone's own setting (DC-263; the Appearance screen M37 comes with Settings).
class OneApp extends ConsumerStatefulWidget {
  const OneApp({super.key, this.themeMode = ThemeMode.system});
  final ThemeMode themeMode;
  @override
  ConsumerState<OneApp> createState() => _OneAppState();
}

class _OneAppState extends ConsumerState<OneApp> with WidgetsBindingObserver {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    Future.microtask(() {
      ref.read(lockProvider.notifier).load();
      ref.read(authProvider.notifier).restore();
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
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
    // Signed out (by the student, by another device, or after five wrong tries): the next account starts without a lock.
    ref.listen(authProvider, (prev, next) {
      if (prev?.status == AuthStatus.signedIn && next.status != AuthStatus.signedIn) ref.read(lockProvider.notifier).reset();
    });
    return MaterialApp(
      title: 'DOS Club One',
      debugShowCheckedModeBanner: false,
      theme: oneTheme(Brightness.light),
      darkTheme: oneTheme(Brightness.dark),
      themeMode: widget.themeMode,
      home: switch (auth.status) {
        AuthStatus.starting => const LoadingScreen(),
        AuthStatus.offline => LoadingScreen(offline: true, onRetry: ref.read(authProvider.notifier).restore),
        AuthStatus.signedOut => const SignInScreen(),
        AuthStatus.signedIn => !lock.loaded
            ? const LoadingScreen()
            : lock.locked
                ? const LockedScreen()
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
