import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type Object3D,
} from 'three';

const SKY = 0x9fd0ee;
const SHADOW_RANGE = 26;

/** Owns the renderer, the scene, the camera and the lights. */
export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(60, 1, 0.1, 200);
  private readonly renderer = new WebGLRenderer({ antialias: true });

  constructor(container: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    // Extensions for dark pages put a filter on the picture that turns its colours around.
    this.canvas.style.setProperty('filter', 'none', 'important');
    container.append(this.canvas);

    this.scene.background = new Color(SKY);
    this.scene.fog = new Fog(SKY, 45, 110);
    this.addLights();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Gets ready to draw the scene, also with `guests` who only join it later. The picture would otherwise stand still
   * for up to half a second when they first appear.
   */
  async warmUp(guests: readonly Object3D[]): Promise<void> {
    this.scene.add(...guests);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.render();
    this.scene.remove(...guests);
    this.render();
  }

  private addLights(): void {
    this.scene.add(new HemisphereLight(0xffffff, 0x6a8f5a, 1.7));
    const sun = new DirectionalLight(0xfff3dc, 2.4);
    sun.position.set(14, 26, -12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, {
      left: -SHADOW_RANGE,
      right: SHADOW_RANGE,
      top: SHADOW_RANGE,
      bottom: -SHADOW_RANGE,
      near: 1,
      far: 70,
    });
    this.scene.add(sun);
  }

  private resize(): void {
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }
}
