import 'package:flutter_test/flutter_test.dart';
import 'package:one/core/links.dart';

void main() {
  test('DEL-1 the two Settings rows write to the club with the subject filled in (DC-368)', () {
    expect(OneLinks.deleteAccountMail.toString(), 'mailto:info@descienceosclub.com?subject=Delete%20my%20account');
    expect(OneLinks.requestDataMail.toString(), 'mailto:info@descienceosclub.com?subject=Request%20my%20data');
    expect(isOpenableLink(OneLinks.deleteAccountMail), isTrue);
  });
}
