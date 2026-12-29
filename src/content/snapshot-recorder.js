import { MessageType } from '../shared/constants.js';
import { snapshotSignature } from '../shared/analytics/snapshots.js';
import { sendRuntimeMessage } from './extension-context.js';

export class SnapshotRecorder {
  #lastSignature = null;

  record(snapshot) {
    if (!snapshot) {
      return;
    }

    const signature = snapshotSignature(snapshot);

    if (signature === this.#lastSignature) {
      return;
    }

    this.#lastSignature = signature;

    sendRuntimeMessage({ type: MessageType.RECORD_SNAPSHOT, snapshot }).catch(() => {
      this.#lastSignature = null;
    });
  }
}
