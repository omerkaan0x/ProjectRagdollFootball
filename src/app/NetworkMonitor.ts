import type { PredictionTuning } from '../config/PredictionTuning';
import type { MatchConnection } from '../network/MatchConnection';
import type { NetworkConditions } from '../network/transport/NetworkConditions';
import type { TrafficMeter } from '../network/transport/TrafficMeter';
import type { MatchPrediction } from '../prediction/MatchPrediction';
import type { PlaybackClock } from '../presentation/playback/PlaybackClock';
import { NetworkPanel, type NetworkReadings } from '../presentation/ui/NetworkPanel';

export interface NetworkSources {
  readonly clock: PlaybackClock;
  readonly traffic: TrafficMeter;
  readonly prediction: MatchPrediction;
}

/** Measures the connection once per second and shows the result. */
export class NetworkMonitor {
  private readonly readings: NetworkReadings = { ping: 0, delay: 0, error: 0, received: 0, sent: 0 };

  constructor(
    private readonly sources: NetworkSources,
    conditions: NetworkConditions,
    prediction: PredictionTuning,
  ) {
    new NetworkPanel(conditions, prediction, this.readings);
  }

  readonly reportPing = (roundTrip: number): void => {
    this.readings.ping = roundTrip * 1000;
  };

  watch(connection: MatchConnection): void {
    setInterval(() => {
      connection.ping();
      const { clock, traffic, prediction } = this.sources;
      this.readings.delay = clock.delay * 1000;
      this.readings.error = prediction.error * 100;
      Object.assign(this.readings, traffic.take());
    }, 1000);
  }
}
