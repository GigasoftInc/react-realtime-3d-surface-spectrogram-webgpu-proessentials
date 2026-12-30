import type { Field } from './field';

/** Asks for the camera. The pictures are only measured, they are not kept and not sent. */
export async function openWebcam(columns: number, rows: number, smoothing: () => number): Promise<Field> {
  if (!navigator.mediaDevices) throw new Error('This browser gives a camera only to pages with https.');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: columns }, height: { ideal: rows }, facingMode: 'user' } });
  const video = document.createElement('video');
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();
  const context = new OffscreenCanvas(columns, rows).getContext('2d', { willReadFrequently: true })!;
  let shown = -1, fresh = true;

  return {
    columns, rows,
    across: { label: 'Left to right', from: 0, to: columns },
    deep: { label: 'Bottom to top', from: 0, to: rows },
    up: { label: 'Brightness (%)', from: 0, to: 100 },
    shape: [3.2, 0.6, 3.2 * rows / columns],
    write(heights) {
      if (video.currentTime === shown || video.videoWidth === 0) return false;
      shown = video.currentTime;
      const wide = Math.min(video.videoWidth, video.videoHeight * columns / rows), high = wide * rows / columns;
      context.filter = `blur(${smoothing()}px)`;
      context.setTransform(-1, 0, 0, 1, columns, 0); // like a mirror
      context.drawImage(video, (video.videoWidth - wide) / 2, (video.videoHeight - high) / 2, wide, high, 0, 0, columns, rows);
      const { data } = context.getImageData(0, 0, columns, rows);
      // A part of the picture before stays, that takes the noise away.
      const part = fresh ? 1 : 0.5;
      fresh = false;
      for (let row = 0; row < rows; row++) {
        let from = (rows - 1 - row) * columns * 4;
        for (let i = row * columns, end = i + columns; i < end; i++, from += 4) {
          const light = (data[from] * 0.299 + data[from + 1] * 0.587 + data[from + 2] * 0.114) / 2.55;
          heights[i] += (light - heights[i]) * part;
        }
      }
      return true;
    },
    close() { for (const track of stream.getTracks()) track.stop(); },
  };
}
