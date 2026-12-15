import 'package:flutter_test/flutter_test.dart';
import 'package:one/core/links.dart';

void main() {
  test('SEC-LNK-1 the phone opens only secure web addresses and mail addresses', () {
    for (final ok in ['https://osf.descienceosclub.com/privacy-policy', 'HTTPS://example.test/a', 'mailto:info@descienceosclub.com']) {
      expect(isOpenableLink(Uri.parse(ok)), isTrue, reason: ok);
    }
    for (final bad in ['http://example.test/a', 'javascript:alert(1)', 'intent://scan/#Intent;scheme=zxing;end', 'tel:+9190000000000', 'sms:+9190000000000', 'file:///etc/hosts', 'content://contacts/people', 'com.descienceosclub.one://auth?code=x', 'market://details?id=x', '//example.test/a', 'example.test/a', '']) {
      expect(isOpenableLink(Uri.parse(bad)), isFalse, reason: bad);
    }
  });

  test('SEC-LNK-2 an address with no host is refused even when its scheme is allowed', () {
    expect(isOpenableLink(Uri.parse('https:///a')), isFalse);
    expect(isOpenableLink(Uri.parse('https://user:pass@example.test/a')), isFalse, reason: 'a name and password in the address is a phishing trick');
  });

  test('SEC-LNK-3 the real opener answers false and starts nothing for a refused address', () async {
    final open = realLinkOpener((_) async => fail('must not launch'));
    expect(await open(Uri.parse('javascript:alert(1)')), isFalse);
  });

  test('SEC-LNK-4 the real opener launches an allowed address in the phone browser', () async {
    Uri? launched;
    final open = realLinkOpener((u) async { launched = u; return true; });
    expect(await open(Uri.parse('https://example.test/a')), isTrue);
    expect(launched, Uri.parse('https://example.test/a'));
  });
}
