import GUI from 'lil-gui';
import type { PredictionTuning } from '../../config/PredictionTuning';
import type { NetworkConditions } from '../../network/transport/NetworkConditions';

/** What the panel shows; the owner keeps it up to date. */
export interface NetworkReadings {
  /** Milliseconds. */
  ping: number;
  /** Milliseconds by which other players are shown later than they arrive. */
  delay: number;
  /** Centimetres between the own player here and on the server. */
  error: number;
  /** Kilobytes per second. */
  received: number;
  sent: number;
}

/** Shows how good the connection is and imitates a worse one. For development. */
export class NetworkPanel {
  constructor(conditions: NetworkConditions, prediction: PredictionTuning, readings: NetworkReadings) {
    const gui = new GUI({ title: 'Ağ', width: 290 });
    const measured = gui.addFolder('Ölçülen');
    measured.add(readings, 'ping').name('Ping (ms)').decimals(0).listen().disable();
    measured.add(readings, 'delay').name('Yumuşatma payı (ms)').decimals(0).listen().disable();
    measured.add(readings, 'error').name('Sunucudan fark (cm)').decimals(0).listen().disable();
    measured.add(readings, 'received').name('Gelen (KB/sn)').decimals(1).listen().disable();
    measured.add(readings, 'sent').name('Giden (KB/sn)').decimals(1).listen().disable();

    const imitated = gui.addFolder('Kötü bağlantı dene');
    imitated.add(conditions, 'ping', 0, 400, 10).name('Ek ping (ms)');
    imitated.add(conditions, 'jitter', 0, 100, 5).name('Dalgalanma (ms)');
    imitated.add(conditions, 'loss', 0, 10, 0.5).name('Kayıp (%)');
    gui.add(prediction, 'enabled').name('Tuşa anında tepki');
    if (innerWidth < 760) gui.close();
  }
}
