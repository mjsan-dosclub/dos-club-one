import 'package:material_ui/material_ui.dart';

/// Line icons copied from the board SVGs (24 x 24 box, stroke 1.8, round caps and joins).
enum OneIconShape { back, lock, bell, home, calendar, certificate, bars, code, dots, download, link, chevron }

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
