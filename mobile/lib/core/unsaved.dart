import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import 'tokens.dart';
import 'widgets.dart';

/// Whether the open screen holds changes that are not saved (DC-376). A plain holder: it is read when the student tries to leave, never watched.
class Unsaved {
  bool any = false;
}

final unsavedProvider = Provider((_) => Unsaved());

/// True when it is fine to leave: nothing to lose, or the student chose to lose it.
Future<bool> okToLeave(BuildContext context, Unsaved unsaved) async {
  if (!unsaved.any) return true;
  final leave = await askLeave(context);
  if (leave) unsaved.any = false;
  return leave;
}

/// "Leave without saving?" True when the student chooses to leave.
Future<bool> askLeave(BuildContext context) async {
  final leave = await showModalBottomSheet<bool>(
    context: context,
    backgroundColor: OneColors.of(context).card,
    builder: (ctx) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.all(pagePadding),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          const Text('Leave without saving?', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
          Padding(padding: const EdgeInsets.only(top: 4, bottom: 16), child: Text('You have changes that are not saved.', style: TextStyle(fontSize: 14, color: OneColors.of(ctx).muted))),
          OneButton('Stay', kind: OneButtonKind.primary, onPressed: () => Navigator.of(ctx).pop(false)),
          const SizedBox(height: 8),
          OneButton('Leave without saving', onPressed: () => Navigator.of(ctx).pop(true)),
        ]),
      ),
    ),
  );
  return leave == true;
}

/// A form on its own screen: going back with something typed and not saved asks first (DC-377).
class LeaveGuard extends StatelessWidget {
  const LeaveGuard({super.key, required this.watch, required this.dirty, required this.onLeave, required this.builder});
  final List<Listenable> watch; // the text boxes, so typing is noticed
  final bool Function() dirty;
  final VoidCallback onLeave;
  final Widget Function(BuildContext context, VoidCallback back) builder;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
        listenable: Listenable.merge(watch),
        builder: (context, _) {
          Future<void> back() async {
            if (!dirty() || await askLeave(context)) onLeave();
          }

          return PopScope(
            canPop: !dirty(),
            onPopInvokedWithResult: (didPop, _) {
              if (!didPop) back();
            },
            child: builder(context, back),
          );
        },
      );
}
