/// India time only (DC-156): every time and day shown in the app is IST, whatever the phone's own zone is.
const _istOffset = Duration(hours: 5, minutes: 30);
const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

DateTime _ist(DateTime utc) => utc.toUtc().add(_istOffset);

/// Now in India (IST), whatever zone the phone is set to. The year and month pickers use it to stop at "this month".
DateTime istNow([DateTime? now]) => _ist(now ?? DateTime.now());

/// This month in India as "YYYY-MM".
String istMonth([DateTime? now]) { final t = istNow(now); return '${t.year}-${t.month.toString().padLeft(2, '0')}'; }

/// "7:42 PM" from an ISO time such as 2026-12-13T14:12:00.000Z.
String istTime(String iso) {
  final t = _ist(DateTime.parse(iso));
  final h = t.hour % 12 == 0 ? 12 : t.hour % 12;
  return '$h:${t.minute.toString().padLeft(2, '0')} ${t.hour < 12 ? 'AM' : 'PM'}';
}

/// "5 Jan 2027" from 2027-01-05 (a calendar day, no zone involved) or from an ISO time (shown as the India day).
String dayLabel(String value) {
  final d = value.length == 10 ? DateTime.parse('${value}T00:00:00Z') : _ist(DateTime.parse(value));
  return '${d.day} ${_months[d.month - 1]} ${d.year}';
}

/// "3 minutes ago", "1 hour ago", "2 days ago".
String ago(String iso, DateTime now) {
  final m = now.toUtc().difference(DateTime.parse(iso).toUtc()).inMinutes;
  if (m < 1) return 'just now';
  if (m < 60) return '$m minute${m == 1 ? '' : 's'} ago';
  if (m < 60 * 24) return '${m ~/ 60} hour${m ~/ 60 == 1 ? '' : 's'} ago';
  return '${m ~/ (60 * 24)} day${m ~/ (60 * 24) == 1 ? '' : 's'} ago';
}

/// "2h", "1d", "5m": the short age on the Notifications list (the web page's wording).
String agoShort(DateTime at, DateTime now) {
  final m = now.toUtc().difference(at.toUtc()).inMinutes;
  if (m < 60) return '${m < 1 ? 1 : m}m';
  if (m < 60 * 24) return '${(m / 60).round()}h';
  return '${(m / (60 * 24)).round()}d';
}

const _days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/// "Friday 4 Dec" from an ISO time (the India day).
String dayLong(String iso) {
  final d = _ist(DateTime.parse(iso));
  return '${_days[d.weekday - 1]} ${d.day} ${_months[d.month - 1]}';
}

/// "27 Nov" from 2026-11-27.
String dayShort(String date) {
  final d = DateTime.parse('${date}T00:00:00Z');
  return '${d.day} ${_months[d.month - 1]}';
}

const _daysShort = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/// "Fri 4 Dec" from 2026-12-04 (a calendar day, no zone involved).
String dayWeekShort(String date) {
  final d = DateTime.parse('${date}T00:00:00Z');
  return '${_daysShort[d.weekday - 1]} ${d.day} ${_months[d.month - 1]}';
}

/// "Friday 27 Nov 2026" from 2026-11-27.
String dayWeekLong(String date) {
  final d = DateTime.parse('${date}T00:00:00Z');
  return '${_days[d.weekday - 1]} ${d.day} ${_months[d.month - 1]} ${d.year}';
}

/// "28 Nov" from an ISO time (the India day).
String dayMonthIst(String iso) {
  final d = _ist(DateTime.parse(iso));
  return '${d.day} ${_months[d.month - 1]}';
}

/// "12 to 14 Jan 2027" for two days in one month; otherwise both days in full. One day shows once.
String dayRange(String start, String end) {
  if (start == end) return dayLabel(start);
  final a = DateTime.parse('${start}T00:00:00Z'), b = DateTime.parse('${end}T00:00:00Z');
  if (a.year == b.year && a.month == b.month) return '${a.day} to ${dayLabel(end)}';
  return '${dayLabel(start)} to ${dayLabel(end)}';
}
