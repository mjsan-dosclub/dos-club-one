import 'package:file_picker/file_picker.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../skills/week_report_models.dart';

typedef ReportPicker = Future<PickedReport?> Function();

/// Opens the phone's file chooser for a weekly report. A test replaces it. Null means the student closed the chooser.
final reportPickerProvider = Provider<ReportPicker>((ref) => () async {
      final f = await FilePicker.pickFile(type: FileType.custom, allowedExtensions: reportExtensions);
      if (f == null) return null;
      return PickedReport(name: f.name, size: await f.length() ?? 0, read: f.readAsBytes);
    });
