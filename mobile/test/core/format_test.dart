import 'package:flutter_test/flutter_test.dart';
import 'package:one/core/format.dart';

void main() {
  test('times are India time, whatever the phone zone', () {
    expect(istTime('2026-12-13T14:12:00.000Z'), '7:42 PM');
    expect(istTime('2026-12-13T18:29:00.000Z'), '11:59 PM');
    expect(istTime('2026-12-13T18:30:00.000Z'), '12:00 AM'); // already the next India day
    expect(istTime('2026-12-13T06:30:00.000Z'), '12:00 PM');
  });

  test('days: a calendar day stays as it is, a time becomes the India day', () {
    expect(dayLabel('2027-01-05'), '5 Jan 2027');
    expect(dayLabel('2026-12-31T19:00:00.000Z'), '1 Jan 2027'); // 00:30 IST next day
  });

  test('ago', () {
    final now = DateTime.utc(2026, 12, 13, 12, 0);
    expect(ago('2026-12-13T11:57:00Z', now), '3 minutes ago');
    expect(ago('2026-12-13T11:59:30Z', now), 'just now');
    expect(ago('2026-12-13T11:00:00Z', now), '1 hour ago');
    expect(ago('2026-12-11T12:00:00Z', now), '2 days ago');
  });
}
