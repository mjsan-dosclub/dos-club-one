import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'auth/auth_controller.dart';
import 'core/theme.dart';
import 'screens/blocked_screen.dart';
import 'screens/home_screen.dart';
import 'screens/loading_screen.dart';
import 'screens/sign_in_screen.dart';
import 'screens/takeover_screen.dart';

/// Light, dark, or the phone's own setting (DC-263; the Appearance screen M37 comes with Settings).
class OneApp extends ConsumerStatefulWidget {
  const OneApp({super.key, this.themeMode = ThemeMode.system});
  final ThemeMode themeMode;
  @override
  ConsumerState<OneApp> createState() => _OneAppState();
}

class _OneAppState extends ConsumerState<OneApp> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(authProvider.notifier).restore());
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authProvider);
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
        AuthStatus.signedIn => const HomeScreen(),
        AuthStatus.takeover => const TakeoverScreen(),
        AuthStatus.replaced => const BlockedScreen(replaced: true),
        AuthStatus.blocked => const BlockedScreen(replaced: false),
      },
    );
  }
}
