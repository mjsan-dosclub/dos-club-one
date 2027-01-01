import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Which tab was open under Skills and Hackathons, so coming back lands on it (DC-377).
final tabMemoryProvider = Provider((_) => <String, int>{});
