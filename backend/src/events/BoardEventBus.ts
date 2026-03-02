import { EventEmitter } from "events";
import { BoardDomainEvent } from "../types/events";

const BOARD_EVENT = "board-event";

export class BoardEventBus extends EventEmitter {
  publish(event: BoardDomainEvent): void {
    this.emit(BOARD_EVENT, event);
  }

  subscribe(listener: (event: BoardDomainEvent) => void): () => void {
    this.on(BOARD_EVENT, listener);

    return () => {
      this.off(BOARD_EVENT, listener);
    };
  }
}
