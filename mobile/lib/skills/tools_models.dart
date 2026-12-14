/// Key skills and tools the student edits on the phone (DC-312). The same fields and limits as the web's "Key skills & tools".
class ToolItem {
  const ToolItem({required this.id, required this.name, required this.version, required this.experienceMonths, required this.lastUsedYear});
  final String id, name;
  final String? version;
  final int experienceMonths;
  final int? lastUsedYear;

  factory ToolItem.fromJson(Map<String, dynamic> j) => ToolItem(
        id: j['id'] as String,
        name: j['name'] as String,
        version: j['version'] as String?,
        experienceMonths: j['experienceMonths'] as int,
        lastUsedYear: j['lastUsedYear'] as int?,
      );

  /// The web's list line: "18 month(s) · last used 2026", or "Learning" when there is no experience yet.
  String get line => '${experienceMonths > 0 ? '$experienceMonths month(s)' : 'Learning'}${lastUsedYear != null ? ' · last used $lastUsedYear' : ''}';
}

class ToolList {
  const ToolList({required this.items, required this.max});
  final List<ToolItem> items;
  final int max;
  factory ToolList.fromJson(Map<String, dynamic> j) => ToolList(items: [for (final t in (j['items'] as List)) ToolItem.fromJson(t as Map<String, dynamic>)], max: j['max'] as int);
}

/// What the student typed. Empty experience is sent as 0 and an empty year as nothing, as the web form does.
class ToolInput {
  const ToolInput({required this.name, required this.version, required this.experienceMonths, required this.lastUsedYear});
  final String name, version, experienceMonths, lastUsedYear;
  Map<String, Object?> toJson() => {'name': name, 'version': version, 'experienceMonths': experienceMonths, 'lastUsedYear': lastUsedYear};
}

/// Why a change did not go through, so the screen can say what happened, why and what to do.
enum ItemFailure { none, fields, refused, session, server, unreachable }

/// The server's answer to a change: [ok], or why not: [fields] (a message per field), [message] (a refusal in the server's words),
/// a session that ended, a fault on the server, or no connection.
class ItemSaveResult {
  const ItemSaveResult({required this.ok, this.fields = const {}, this.message, this.failure = ItemFailure.none});
  final bool ok;
  final Map<String, String> fields;
  final String? message;
  final ItemFailure failure;
}
