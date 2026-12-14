import 'dart:typed_data';

import 'tools_models.dart' show ItemSaveResult;

/// The weekly report file on the phone (DC-327). Same limits as the website's upload.
const reportMaxBytes = 4 * 1024 * 1024;
const reportExtensions = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'ppt', 'pptx', 'rtf', 'odt', 'ods', 'odp'];

class PickedReport {
  const PickedReport({required this.name, required this.size, required this.read});
  final String name;
  final int size;
  final Future<Uint8List> Function() read;
}

/// What the server answered to a sent report: the usual save result, and whether it came after the due date.
class ReportSent {
  const ReportSent(this.result, {this.late = false});
  final ItemSaveResult result;
  final bool late;
}
