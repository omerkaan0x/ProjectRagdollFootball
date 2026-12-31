import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

type Painter = (context: CanvasRenderingContext2D, width: number, height: number) => void;

export const paintTexture = (width: number, height: number, paint: Painter): CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  paint(context, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

export const createNetTexture = (repeatX: number, repeatY: number): CanvasTexture => {
  const texture = paintTexture(64, 64, (context, width, height) => {
    context.strokeStyle = 'rgba(255,255,255,0.95)';
    context.lineWidth = 7;
    context.strokeRect(0, 0, width, height);
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
};
