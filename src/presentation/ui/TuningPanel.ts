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
    const { locomotion, jump, slide, kick, dribble, juggle, skill, defence, ragdoll, ball } = config;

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
    movement.add(slide, 'push', 0, 3).name('Kayma itişi, yeni koşan (m/s)');
    movement.add(slide, 'boost', 0, 4).name('Kayma itişi, uzun koşan (m/s)');
    movement.add(slide, 'duration', 0.5, 1.6).name('En uzun kayma (sn)');
    movement.add(slide, 'glideTime', 0, 0.45).name('Kaymada hızı koruma (sn)');

    const balance = gui.addFolder('Denge');
    balance.add(ragdoll.drive, 'uprightTorque', 100, 2000).name('Dik durma gücü');
    balance.add(ragdoll.drive, 'moveForce', 300, 2500).name('Hareket gücü');
    balance.add(ragdoll.balance, 'runUpTime', 0, 2.5).name('Düşmek için hızlı koşu (sn)');
    balance.add(ragdoll.balance, 'knockdownImpact', 2.5, 12).name('Normalde devrilme (m/s)');
    balance.add(ragdoll.balance, 'runningKnockdownImpact', 2.5, 8).name('Uzun koşuda devrilme (m/s)');
    balance.add(ragdoll.balance, 'crashSpeed', 2, 8).name('Çarpışma hızı (m/s)');
    balance.add(ragdoll.balance, 'squeezeTime', 0.1, 2).name('Sıkışınca düşme (sn)');
    balance.add(ragdoll.balance, 'staggerStrength', 0.05, 1).name('Sersemken güç');
    balance.add(ragdoll.fall, 'limpStrength', 0, 0.5).name('Yerdeki kas gücü');
    balance.add(ragdoll.fall, 'minDownTime', 0.2, 3).name('Yerde kalma (sn)');
    balance.add(ragdoll.fall, 'getUpTime', 0.4, 2.5).name('Kalkma süresi (sn)');

    const shooting = gui.addFolder('Şut ve top');
    shooting.add(kick.ground.shot, 'maxSpeed', 12, 45).name('En yüksek şut hızı');
    shooting.add(kick.ground.shot, 'maxLoft', 0, 45).name('Şut yüksekliği (°)');
    shooting.add(kick.ground.lob, 'maxSpeed', 10, 25).name('En yüksek orta hızı');
    shooting.add(kick.ground.lob, 'maxLoft', 25, 65).name('Orta yüksekliği (°)');
    shooting.add(kick.volley.shot, 'maxSpeed', 12, 45).name('En yüksek vole hızı');
    shooting.add(kick.bicycle.shot, 'maxSpeed', 12, 45).name('En yüksek röveşata hızı');
    shooting.add(kick.header, 'maxSpeed', 8, 30).name('En yüksek kafa hızı');
    shooting.add(kick, 'patience', 0.2, 1.2).name('Havadaki topu bekleme (sn)');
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

    const skills = gui.addFolder('Sektirme ve çalım');
    skills.add(juggle, 'airTime', 0.6, 1.2).name('Sektirme yüksekliği (sn)');
    skills.add(skill, 'patience', 0.2, 1.2).name('Çalım için topu bekleme (sn)');
    skills.add(skill.roulette, 'maxPace', 2, 6).name('Marsilya dönüşü hızı (m/s)');
    skills.add(skill.rainbow, 'maxPace', 2, 6).name('Rainbow hızı (m/s)');
    skills.add(skill.rainbow, 'airTime', 1.1, 1.8).name('Rainbow yüksekliği (sn)');

    const defending = gui.addFolder('Defans');
    defending.add(defence.stance, 'speed', 1, 5).name('Duruşta hız (m/s)');
    defending.add(defence.stance, 'sprintSpeed', 2, 6).name('Duruşta koşu hızı (m/s)');
    defending.add(defence.stance, 'crouch', 0, 0.25).name('Alçalma (m)');
    defending.add(defence.tackle, 'speed', 2, 9).name('Ayak koyunca top hızı (m/s)');
    defending.add(defence.tackle, 'lossTime', 0, 2).name('Rakip topu geri alamaz (sn)');
    defending.add(defence.tackle, 'shock', 0, 1).name('Rakibin sendelemesi');

    [movement, balance, shooting, dribbling, skills, defending].forEach((folder) => folder.close());
    if (innerWidth < 760) gui.close();
  }
}
