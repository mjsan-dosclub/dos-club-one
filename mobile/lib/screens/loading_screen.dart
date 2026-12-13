import 'package:material_ui/material_ui.dart';

import '../core/tokens.dart';
import '../core/widgets.dart';

/// Board M35: shown for a moment when the app opens.
class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(children: [
            Expanded(
              child: Center(
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Image.asset('assets/brand/dos-club-mark.png', width: 132, height: 132, semanticLabel: 'DOS Club'),
                  const SizedBox(height: 18),
                  Text.rich(TextSpan(children: [
                    const TextSpan(text: 'DOS Club '),
                    TextSpan(text: 'One', style: TextStyle(color: c.green)),
                  ]), style: const TextStyle(fontSize: 30, fontWeight: FontWeight.w600, letterSpacing: -0.75)),
                  const SizedBox(height: 6),
                  Text('Descience Open Source Club', style: TextStyle(fontSize: 14, color: c.muted)),
                ]),
              ),
            ),
            Padding(padding: const EdgeInsets.only(bottom: 12), child: Text('An initiative of Touchmark Descience Pvt Ltd', textAlign: TextAlign.center, style: TextStyle(fontSize: 12, height: 1.5, color: c.muted))),
          ]),
        ),
      ),
    );
  }
}

/// Board M36: while the app asks the server who is signed in, or cannot reach it.
class LoadingScreen extends StatelessWidget {
  const LoadingScreen({super.key, this.offline = false, this.onRetry});
  final bool offline;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(children: [
            Expanded(
              child: Center(
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  SizedBox(
                    width: 132,
                    height: 132,
                    child: Stack(alignment: Alignment.center, children: [
                      if (!offline) SizedBox(width: 124, height: 124, child: CircularProgressIndicator(strokeWidth: 4, color: c.green, backgroundColor: c.track)),
                      Image.asset('assets/brand/dos-club-mark.png', width: 96, height: 96, semanticLabel: 'DOS Club'),
                    ]),
                  ),
                  const SizedBox(height: 16),
                  const Text('Getting your week ready', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 16),
                  Text('Checking your membership and sessions.', style: TextStyle(fontSize: 13.5, color: c.muted)),
                ]),
              ),
            ),
            if (offline)
              OneCard(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const MonoLabel('No connection'),
                  const SizedBox(height: 6),
                  Text('We could not reach DOS Club One', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: c.red)),
                  const SizedBox(height: 2),
                  Text('Check your internet and try again. Certificates you opened before are still on this phone.', style: TextStyle(fontSize: 13.5, height: 1.5, color: c.muted)),
                  const SizedBox(height: 12),
                  OneButton('Try again', onPressed: onRetry),
                ]),
              ),
          ]),
        ),
      ),
    );
  }
}
