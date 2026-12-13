import 'package:material_ui/material_ui.dart';

/// Line icons copied from the board SVGs (24 x 24 box, stroke 1.8, round caps and joins).
enum OneIconShape { back, lock, bell, home, calendar, certificate, bars, code, dots, download, link, chevron, passport, star, card, person, gear, signOut, bookmark }

class OneIcon extends StatelessWidget {
  const OneIcon(this.shape, {super.key, required this.size, required this.color});
  final OneIconShape shape;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) => SizedBox(width: size, height: size, child: CustomPaint(painter: _IconPainter(shape, color)));
}

class _IconPainter extends CustomPainter {
  _IconPainter(this.shape, this.color);
  final OneIconShape shape;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 24;
    canvas.scale(k);
    final p = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    final path = Path();
    switch (shape) {
      case OneIconShape.back: // M15 5l-7 7 7 7
        path
          ..moveTo(15, 5)
          ..lineTo(8, 12)
          ..lineTo(15, 19);
      case OneIconShape.lock: // rect x4 y10 w16 h11 rx3; M8 10V7a4 4 0 0 1 8 0v3
        path
          ..addRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(4, 10, 16, 11), const Radius.circular(3)))
          ..moveTo(8, 10)
          ..lineTo(8, 7)
          ..arcToPoint(const Offset(16, 7), radius: const Radius.circular(4), clockwise: true)
          ..lineTo(16, 10);
      case OneIconShape.bell: // M6 9a6 6 0 0 1 12 0c0 6 2 7 2 8H4c0-1 2-2 2-8z M10 21h4
        path
          ..moveTo(6, 9)
          ..arcToPoint(const Offset(18, 9), radius: const Radius.circular(6), clockwise: true)
          ..cubicTo(18, 15, 20, 16, 20, 17)
          ..lineTo(4, 17)
          ..cubicTo(4, 16, 6, 15, 6, 9)
          ..close()
          ..moveTo(10, 21)
          ..lineTo(14, 21);
      case OneIconShape.home: // M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z
        path
          ..moveTo(3, 11)
          ..lineTo(12, 3)
          ..lineTo(21, 11)
          ..lineTo(21, 20)
          ..arcToPoint(const Offset(20, 21), radius: const Radius.circular(1), clockwise: true)
          ..lineTo(15, 21)
          ..lineTo(15, 15)
          ..lineTo(9, 15)
          ..lineTo(9, 21)
          ..lineTo(4, 21)
          ..arcToPoint(const Offset(3, 20), radius: const Radius.circular(1), clockwise: true)
          ..close();
      case OneIconShape.calendar: // rect x3 y5 w18 h16 rx3; M8 3v4 M16 3v4 M3 10h18
        path
          ..addRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(3, 5, 18, 16), const Radius.circular(3)))
          ..moveTo(8, 3)
          ..lineTo(8, 7)
          ..moveTo(16, 3)
          ..lineTo(16, 7)
          ..moveTo(3, 10)
          ..lineTo(21, 10);
      case OneIconShape.certificate: // rect x3 y4 w18 h13 rx2; M8 21l4-3 4 3V17
        path
          ..addRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(3, 4, 18, 13), const Radius.circular(2)))
          ..moveTo(8, 21)
          ..lineTo(12, 18)
          ..lineTo(16, 21)
          ..lineTo(16, 17);
      case OneIconShape.bars: // M4 20V10M10 20V4M16 20v-8M22 20H2
        path
          ..moveTo(4, 20)
          ..lineTo(4, 10)
          ..moveTo(10, 20)
          ..lineTo(10, 4)
          ..moveTo(16, 20)
          ..lineTo(16, 12)
          ..moveTo(22, 20)
          ..lineTo(2, 20);
      case OneIconShape.code: // M8 6l-6 6 6 6M16 6l6 6-6 6M14 4l-4 16
        path
          ..moveTo(8, 6)
          ..lineTo(2, 12)
          ..lineTo(8, 18)
          ..moveTo(16, 6)
          ..lineTo(22, 12)
          ..lineTo(16, 18)
          ..moveTo(14, 4)
          ..lineTo(10, 20);
      case OneIconShape.download: // M12 3v12M7 11l5 5 5-5M4 21h16
        path
          ..moveTo(12, 3)
          ..lineTo(12, 15)
          ..moveTo(7, 11)
          ..lineTo(12, 16)
          ..lineTo(17, 11)
          ..moveTo(4, 21)
          ..lineTo(20, 21);
      case OneIconShape.link: // M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1
        path
          ..moveTo(10, 14)
          ..arcToPoint(const Offset(15.7, 14), radius: const Radius.circular(4), clockwise: false)
          ..lineTo(18.7, 11)
          ..arcToPoint(const Offset(13, 5.3), radius: const Radius.circular(4), clockwise: false)
          ..lineTo(12, 6.3)
          ..moveTo(14, 10)
          ..arcToPoint(const Offset(8.3, 10), radius: const Radius.circular(4), clockwise: false)
          ..lineTo(5.3, 13)
          ..arcToPoint(const Offset(11, 18.7), radius: const Radius.circular(4), clockwise: false)
          ..lineTo(12, 17.7);
      case OneIconShape.chevron: // M9 5l7 7-7 7
        path
          ..moveTo(9, 5)
          ..lineTo(16, 12)
          ..lineTo(9, 19);
      case OneIconShape.passport: // rect x5 y3 w14 h18 rx3; circle 12,10 r2.5; M8.5 16.5c.6-1.5 1.8-2 3.5-2s2.9.5 3.5 2
        path
          ..addRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(5, 3, 14, 18), const Radius.circular(3)))
          ..addOval(Rect.fromCircle(center: const Offset(12, 10), radius: 2.5))
          ..moveTo(8.5, 16.5)
          ..cubicTo(9.1, 15, 10.3, 14.5, 12, 14.5)
          ..cubicTo(13.7, 14.5, 14.9, 15, 15.5, 16.5);
      case OneIconShape.star: // M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z
        path
          ..moveTo(12, 3)
          ..lineTo(14.7, 8.6)
          ..lineTo(20.8, 9.5)
          ..lineTo(16.4, 13.8)
          ..lineTo(17.4, 19.9)
          ..lineTo(12, 17)
          ..lineTo(6.6, 19.9)
          ..lineTo(7.6, 13.8)
          ..lineTo(3.2, 9.5)
          ..lineTo(9.3, 8.6)
          ..close();
      case OneIconShape.card: // rect x3 y5 w18 h14 rx3; M3 10h18
        path
          ..addRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(3, 5, 18, 14), const Radius.circular(3)))
          ..moveTo(3, 10)
          ..lineTo(21, 10);
      case OneIconShape.bookmark: // M6 3h12v18l-6-4-6 4z
        path
          ..moveTo(6, 3)
          ..lineTo(18, 3)
          ..lineTo(18, 21)
          ..lineTo(12, 17)
          ..lineTo(6, 21)
          ..close();
      case OneIconShape.person: // circle 12,8 r4; M4 21c1-4 4-6 8-6s7 2 8 6
        path
          ..addOval(Rect.fromCircle(center: const Offset(12, 8), radius: 4))
          ..moveTo(4, 21)
          ..cubicTo(5, 17, 8, 15, 12, 15)
          ..cubicTo(16, 15, 19, 17, 20, 21);
      case OneIconShape.gear: // circle 12,12 r3; M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2
        path
          ..addOval(Rect.fromCircle(center: const Offset(12, 12), radius: 3))
          ..moveTo(12, 2)..lineTo(12, 5)
          ..moveTo(12, 19)..lineTo(12, 22)
          ..moveTo(2, 12)..lineTo(5, 12)
          ..moveTo(19, 12)..lineTo(22, 12)
          ..moveTo(5, 5)..lineTo(7, 7)
          ..moveTo(17, 17)..lineTo(19, 19)
          ..moveTo(19, 5)..lineTo(17, 7)
          ..moveTo(7, 17)..lineTo(5, 19);
      case OneIconShape.signOut: // M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9
        path
          ..moveTo(9, 4)
          ..lineTo(5, 4)
          ..arcToPoint(const Offset(4, 5), radius: const Radius.circular(1), clockwise: false)
          ..lineTo(4, 19)
          ..arcToPoint(const Offset(5, 20), radius: const Radius.circular(1), clockwise: false)
          ..lineTo(9, 20)
          ..moveTo(16, 8)
          ..lineTo(20, 12)
          ..lineTo(16, 16)
          ..moveTo(20, 12)
          ..lineTo(9, 12);
      case OneIconShape.dots: // three circles r1.6 at x5, 12, 19
        for (final x in [5.0, 12.0, 19.0]) {
          path.addOval(Rect.fromCircle(center: Offset(x, 12), radius: 1.6));
        }
    }
    canvas.drawPath(path, p);
  }

  @override
  bool shouldRepaint(_IconPainter old) => old.shape != shape || old.color != color;
}
