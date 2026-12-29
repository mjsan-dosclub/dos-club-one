import 'package:flutter_riverpod/flutter_riverpod.dart';

/// DC-369: the store apps offer no renewal payment (members join and renew on the website), so no
/// screen leads to Renew. DC-371: phase 1 has no Billing row either; renewal is planned for phase 2.
/// Only tests of the Renew and Billing screens turn this on.
final inAppRenewalProvider = Provider<bool>((_) => false);
