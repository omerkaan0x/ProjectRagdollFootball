import GUI from 'lil-gui';
import type { GameConfig } from '../../config/GameConfig';

export interface TuningActions {
  readonly pushPlayer: () => void;
  readonly pushDummy: () => void;
  readonly toggleColliders: () => void;
}

/** Live sliders for finding good values. Permanent values belong in src/config. */
export class TuningPanel {
  constructor(config: GameConfig, actions: TuningActions) {
    const gui = new GUI({ title: 'Ayarlar', width: 290 });
    const { locomotion, jump, kick, dribble, ragdoll, ball } = config;

    const tests = gui.addFolder('Deneme');
    tests.add(actions, 'pushPlayer').name('Beni it');
    tests.add(actions, 'pushDummy').name('Mankeni it');
    tests.add(actions, 'toggleColliders').name('Fizik gövdelerini göster');

    const movement = gui.addFolder('Hareket');
    movement.add(locomotion, 'walkSpeed', 1, 5).name('Yürüme hızı');
    movement.add(locomotion, 'sprintSpeed', 3, 9).name('Koşu hızı');
    movement.add(locomotion, 'acceleration', 4, 30).name('İvme');
    movement.add(locomotion, 'baseCadence', 0.8, 2.5).name('Adım sıklığı');
    movement.add(locomotion, 'footLift', 0.02, 0.3).name('Ayak kaldırma');
    movement.add(locomotion, 'leanPerAcceleration', 0, 0.05).name('Eğilme');

    movement.add(jump, 'height', 0.2, 1).name('Zıplama yüksekliği (m)');

    const balance = gui.addFolder('Denge');
    balance.add(ragdoll.drive, 'uprightTorque', 100, 2000).name('Dik durma gücü');
    balance.add(ragdoll.drive, 'moveForce', 300, 2500).name('Hareket gücü');
    balance.add(ragdoll.balance, 'knockdownImpact', 1, 8).name('Devrilme eşiği');
    balance.add(ragdoll.balance, 'staggerStrength', 0.05, 1).name('Sersemken güç');
    balance.add(ragdoll.fall, 'limpStrength', 0, 0.5).name('Yerdeki kas gücü');
    balance.add(ragdoll.fall, 'minDownTime', 0.2, 3).name('Yerde kalma (sn)');
    balance.add(ragdoll.fall, 'getUpTime', 0.4, 2.5).name('Kalkma süresi (sn)');

    const shooting = gui.addFolder('Şut ve top');
    shooting.add(kick, 'maxSpeed', 12, 45).name('En yüksek şut hızı');
    shooting.add(kick, 'maxLoft', 0, 45).name('Şut yüksekliği (°)');
    shooting.add(kick, 'curlSpin', 0, 120).name('Falso dönüşü');
    shooting.add(ball, 'magnus', 0, 0.01).name('Falso etkisi');

    const dribbling = gui.addFolder('Top sürme');
    dribbling.add(dribble, 'enabled').name('Ayak topa gitsin');
    dribbling.add(dribble, 'lead', 0.5, 0.75).name('Topa uzanma (m)');
    dribbling.add(dribble, 'walkSteps', 1, 7, 1).name('Yürürken kaç adımda bir');
    dribbling.add(dribble, 'sprintSteps', 1, 9, 1).name('Koşarken kaç adımda bir');
    dribbling.add(dribble, 'turnPatience', 0, 0.8).name('Dönüşte topu bekleme (sn)');
    dribbling.add(dribble, 'followSpeed', 0, 4).name('Vücudun topu takibi (m/s)');
    dribbling.add(ball, 'grassDrag', 0.2, 5).name('Çimin topu yavaşlatması');

    [movement, balance, shooting, dribbling].forEach((folder) => folder.close());
    if (innerWidth < 760) gui.close();
  }
}
