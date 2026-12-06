interface FaceDetection {
  boundingBox: DOMRectReadOnly;
}

interface FaceDetectorOptions {
  fastMode?: boolean;
  maxDetectedFaces?: number;
}

declare class FaceDetector {
  constructor(options?: FaceDetectorOptions);
  detect(image: CanvasImageSource): Promise<FaceDetection[]>;
}

interface Window {
  FaceDetector?: typeof FaceDetector;
}
