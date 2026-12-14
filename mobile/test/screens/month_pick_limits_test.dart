import 'package:flutter_test/flutter_test.dart';
import 'package:one/core/format.dart';
import 'package:one/screens/profile_pickers.dart';

// DC-323: start and finish pickers stop at this month in India, and a finish never offers a month before the start.
void main() {
  MonthPick pick({String? min, String? max}) => MonthPick(label: 'x', month: '', year: '', onChanged: (_, _) {}, minMonth: min, maxMonth: max);

  test('without limits every month is offered', () => expect(pick().monthsFor('2025'), hasLength(12)));

  test('in the last allowed year only months up to the limit are offered', () {
    expect(pick(max: '2026-12').monthsFor('2026'), hasLength(12));
    expect(pick(max: '2026-03').monthsFor('2026'), ['01', '02', '03']);
    expect(pick(max: '2026-03').monthsFor('2025'), hasLength(12));
  });

  test('in the first allowed year only months from the limit are offered, also when it is the same year as the last', () {
    expect(pick(min: '2025-09').monthsFor('2025'), ['09', '10', '11', '12']);
    expect(pick(min: '2025-09').monthsFor('2026'), hasLength(12));
    expect(pick(min: '2026-02', max: '2026-04').monthsFor('2026'), ['02', '03', '04']);
  });

  test('istMonth is the current month in India, not the phone zone', () {
    expect(istMonth(DateTime.utc(2026, 12, 31, 20, 0)), '2027-01'); // 1:30 am on 1 Jan in India
    expect(istMonth(DateTime.utc(2026, 12, 31, 18, 0)), '2026-12');
  });

  test('pastYears starts at this year in India and ends at 1990', () {
    final y = pastYears();
    expect(y.first, '${istNow().year}');
    expect(y.last, '1990');
  });
}
