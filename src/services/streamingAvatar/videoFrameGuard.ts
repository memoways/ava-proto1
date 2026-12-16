/**
 * A provider can send frames whose middle is a black block over the character (seen with Tavus on
 * 16 December: room visible on both sides, black where Max should be). Such a frame is never shown:
 * the screen keeps the portrait until a sound frame arrives.
 */

const SAMPLE_WIDTH = 32;
const SAMPLE_HEIGHT = 18;
const BLACK_LUMA = 12;

/** `data` is RGBA, as returned by `getImageData`. */
export function isBlackHoleFrame(data: ArrayLike<number>, width: number, height: number): boolean {
  let center = 0, centerBlack = 0, sides = 0, sideLuma = 0, black = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      const isBlack = luma < BLACK_LUMA;
      if (isBlack) black++;
      const u = (x + 0.5) / width;
      const v = (y + 0.5) / height;
      if (u > 0.25 && u < 0.75 && v < 0.65) {
        center++;
        if (isBlack) centerBlack++;
      } else if (u < 0.12 || u > 0.88) {
        sides++;
        sideLuma += luma;
      }
    }
  }
  if (!center || !sides || centerBlack / center <= 0.6) return false;
  // A dark scene as a whole is not a hole; an entirely black frame is nothing to show either.
  return sideLuma / sides > 35 || black / (width * height) > 0.97;
}

let sampleCanvas: HTMLCanvasElement | null = null;

/** False when the frame cannot be read (not decoded yet, no canvas): the video is then not held back. */
export function videoShowsBlackHole(video: HTMLVideoElement | null): boolean {
  if (!video || video.readyState < 2 || !video.videoWidth) return false;
  sampleCanvas ??= document.createElement("canvas");
  sampleCanvas.width = SAMPLE_WIDTH;
  sampleCanvas.height = SAMPLE_HEIGHT;
  try {
    const context = sampleCanvas.getContext("2d", { willReadFrequently: true });
    if (!context) return false;
    context.drawImage(video, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    const { data } = context.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
    return isBlackHoleFrame(data, SAMPLE_WIDTH, SAMPLE_HEIGHT);
  } catch {
    return false;
  }
}
