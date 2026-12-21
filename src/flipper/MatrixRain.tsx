import { useEffect, useRef } from 'react';

const CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789abcdefghijklmnopqrstuvwxyzﾊﾐﾋｰｳｼﾅﾓﾆｻﾜﾂｵﾘｱﾎﾃﾏｹﾒｴｶｷﾑﾕﾗｾﾈｽﾀﾇﾍ';
const FONT_SIZE = 11;

export function MatrixRain() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let columns: number[] = [];

    const resize = () => {
      canvas.width = window.innerWidth || 390;
      canvas.height = window.innerHeight || 884;
      const cols = Math.floor(canvas.width / FONT_SIZE);
      const rows = Math.ceil(canvas.height / FONT_SIZE);
      columns = Array.from({ length: cols }, () => Math.floor(Math.random() * rows));
    };

    const draw = () => {
      ctx.fillStyle = 'rgba(5, 2, 10, 0.14)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = `bold ${FONT_SIZE}px "Orbitron", monospace`;
      for (let i = 0; i < columns.length; i++) {
        const ch = CHARS[Math.floor(Math.random() * CHARS.length)];
        const x = i * FONT_SIZE;
        const y = columns[i] * FONT_SIZE;
        ctx.fillStyle = i % 5 === 0 ? '#E0FFFF' : i % 2 === 0 ? '#00F0FF' : '#FF2A85';
        ctx.fillText(ch, x, y);
        if (y > canvas.height && Math.random() > 0.95) {
          columns[i] = 0;
        }
        columns[i] += 1;
      }
    };

    resize();
    for (let k = 0; k < 14; k++) draw();

    window.addEventListener('resize', resize);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = reduced ? null : window.setInterval(draw, 55);

    return () => {
      window.removeEventListener('resize', resize);
      if (timer !== null) window.clearInterval(timer);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full z-0 pointer-events-none opacity-85"
    />
  );
}
