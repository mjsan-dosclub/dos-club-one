/// The target role chosen on the phone (DC-325): the role now set and the roles found with everyday job words, as on the web's Career plan.
class RoleChoice {
  const RoleChoice({required this.id, required this.name, required this.category});
  final String id, name, category;
  factory RoleChoice.fromJson(Map<String, dynamic> j) => RoleChoice(id: j['id'] as String, name: j['name'] as String, category: j['category'] as String);
}

class TargetRoleData {
  const TargetRoleData({required this.current, required this.query, required this.roles});
  final RoleChoice? current; // category is '' for the current role: only its name is needed
  final String query;
  final List<RoleChoice> roles;

  factory TargetRoleData.fromJson(Map<String, dynamic> j) {
    final c = j['current'] as Map<String, dynamic>?;
    return TargetRoleData(
      current: c == null ? null : RoleChoice(id: c['id'] as String, name: c['name'] as String, category: ''),
      query: j['query'] as String? ?? '',
      roles: [for (final r in (j['roles'] as List)) RoleChoice.fromJson(r as Map<String, dynamic>)],
    );
  }
}
