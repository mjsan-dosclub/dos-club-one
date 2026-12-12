import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../auth/auth_controller.dart';
import '../core/tokens.dart';
import '../core/widgets.dart';

/// Board M08 (Home). Only the greeting exists so far; the week, next session and shortcuts need `/api/mobile` data routes (next step).
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = OneColors.of(context);
    final me = ref.watch(authProvider).me;
    final first = (me?.name ?? '').split(' ').first;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(pagePadding),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const BrandLogo(height: 36),
            const SizedBox(height: pageGap),
            Text('Hello, $first', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w600, letterSpacing: -0.52)),
            const SizedBox(height: 4),
            Text('Here is your week.', style: TextStyle(fontSize: 13.5, color: c.muted)),
          ]),
        ),
      ),
    );
  }
}
