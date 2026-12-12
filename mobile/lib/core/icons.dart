import 'package:material_ui/material_ui.dart';

/// Line icons copied from the board SVGs (24 x 24 box, stroke 1.8, round caps and joins).
enum OneIconShape { back, fingerprint, lock }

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
      case OneIconShape.fingerprint: // M12 11v4 M8 9a4 4 0 0 1 8 0v3c0 3-1 5-2 7 M5 12a7 7 0 0 1 14 0 M4 17c1-2 1-4 1-5
        path
          ..moveTo(12, 11)
          ..lineTo(12, 15)
          ..moveTo(8, 9)
          ..arcToPoint(const Offset(16, 9), radius: const Radius.circular(4), clockwise: true)
          ..lineTo(16, 12)
          ..cubicTo(16, 15, 15, 17, 14, 19)
          ..moveTo(5, 12)
          ..arcToPoint(const Offset(19, 12), radius: const Radius.circular(7), clockwise: true)
          ..moveTo(4, 17)
          ..cubicTo(5, 15, 5, 13, 5, 12);
      case OneIconShape.lock: // rect x4 y10 w16 h11 rx3; M8 10V7a4 4 0 0 1 8 0v3
        path
          ..addRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(4, 10, 16, 11), const Radius.circular(3)))
          ..moveTo(8, 10)
          ..lineTo(8, 7)
          ..arcToPoint(const Offset(16, 7), radius: const Radius.circular(4), clockwise: true)
          ..lineTo(16, 10);
    }
    canvas.drawPath(path, p);
  }

  @override
  bool shouldRepaint(_IconPainter old) => old.shape != shape || old.color != color;
}
