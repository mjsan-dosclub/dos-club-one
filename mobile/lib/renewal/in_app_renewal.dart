import 'package:flutter_riverpod/flutter_riverpod.dart';

/// DC-369: the store apps offer no renewal payment (members join and renew on the website), so no
/// screen leads to Renew. Only the Renew screen's own tests turn this on.
final inAppRenewalProvider = Provider<bool>((_) => false);
