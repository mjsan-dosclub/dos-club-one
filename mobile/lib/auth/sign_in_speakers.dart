import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/tokens.dart';
import 'auth_controller.dart';
import 'auth_models.dart';

/// Speakers for the first screen (DC-349). Read once per start; an empty list simply hides the row.
final signInSpeakersProvider = FutureProvider<List<SignInSpeaker>>((ref) => ref.read(apiProvider).signInSpeakers());

/// Overlapping round pictures; initials when a speaker has no picture or it cannot load.
class SpeakerFaces extends StatelessWidget {
  const SpeakerFaces({super.key, required this.speakers, this.size = 44});
  final List<SignInSpeaker> speakers;
  final double size;

  String _initials(String name) {
    const titles = {'mr', 'ms', 'mrs', 'miss', 'dr', 'prof', 'shri', 'smt', 'er'};
    final parts = name.split(RegExp(r'\s+')).where((p) => p.isNotEmpty && !titles.contains(p.replaceAll('.', '').toLowerCase())).toList();
    if (parts.isEmpty) return '?';
    return (parts.first[0] + (parts.length > 1 ? parts.last[0] : '')).toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final c = OneColors.of(context);
    const overlap = 12.0;
    return SizedBox(
      height: size,
      width: speakers.isEmpty ? 0 : size + (speakers.length - 1) * (size - overlap),
      child: Stack(children: [
        for (var i = 0; i < speakers.length; i++)
          Positioned(
            left: i * (size - overlap),
            child: Semantics(
              label: speakers[i].name,
              excludeSemantics: true,
              child: Container(
                width: size,
                height: size,
                decoration: BoxDecoration(shape: BoxShape.circle, color: c.greenWash, border: Border.all(color: c.bg, width: 2)),
                clipBehavior: Clip.antiAlias,
                child: speakers[i].photo == null
                    ? _fallback(c, speakers[i].name)
                    : Image.network(speakers[i].photo!, fit: BoxFit.cover, errorBuilder: (_, _, _) => _fallback(c, speakers[i].name)),
              ),
            ),
          ),
      ]),
    );
  }

  Widget _fallback(OneColors c, String name) =>
      Center(child: Text(_initials(name), style: TextStyle(fontSize: size * 0.32, fontWeight: FontWeight.w600, color: c.green)));
}
