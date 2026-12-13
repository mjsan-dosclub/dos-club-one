/// `/api/mobile/notifications` for board M13 (DC-299).
class NoteItem {
  const NoteItem({required this.id, required this.kind, required this.title, required this.body, required this.createdAt});
  final String id, kind, title, body;
  final DateTime createdAt;
  factory NoteItem.fromJson(Map<String, dynamic> j) => NoteItem(id: j['id'] as String, kind: j['kind'] as String, title: j['title'] as String, body: j['body'] as String, createdAt: DateTime.parse(j['createdAt'] as String));
}

class NotesData {
  const NotesData({required this.count, required this.items});
  final int count; // the bell count
  final List<NoteItem> items;
  factory NotesData.fromJson(Map<String, dynamic> j) => NotesData(count: (j['count'] as num).toInt(), items: [for (final i in (j['items'] as List)) NoteItem.fromJson(i as Map<String, dynamic>)]);
}
