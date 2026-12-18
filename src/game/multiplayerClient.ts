import type {
  AbilityCastRecord,
  CardId,
  CarModelId,
  CarStanding,
  CustomLiveryData,
  GameMode,
  InputState,
  MapId,
  MpDraftPayload,
  MpRaceState,
  PartyMatchMode,
  PublicRoomSummary,
  RoomSnapshot,
  SimulationEvent,
  TeamSide,
} from './types';

export type MpConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface MultiplayerClientCallbacks {
  onStatusChange: (status: MpConnectionStatus) => void;
  onRoomsList: (rooms: PublicRoomSummary[]) => void;
  onRoomUpdate: (room: RoomSnapshot, localPlayerId: string) => void;
  onKicked?: (message: string) => void;
  onDraftReceived: (draft: MpDraftPayload) => void;
  onRaceStart: (mapId: MapId, state: MpRaceState) => void;
  onRaceState: (state: MpRaceState) => void;
  onRaceEvents: (events: SimulationEvent[]) => void;
  onRaceFinished: (
    standings: CarStanding[],
    room: RoomSnapshot,
    abilityLogs: AbilityCastRecord[]
  ) => void;
  onError: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerClientCallbacks;
  private status: MpConnectionStatus = 'disconnected';
  private intentionalClose = false;
  private reconnectTimer: number | null = null;
  private pendingMessages: string[] = [];

  private playerId = '';
  private sessionToken = '';
  private activeRoomCode: string | null = null;

  constructor(callbacks: MultiplayerClientCallbacks) {
    this.callbacks = callbacks;
  }

  public getPlayerId(): string {
    return this.playerId;
  }

  public getStatus(): MpConnectionStatus {
    return this.status;
  }

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.intentionalClose = false;
    this.setStatus('connecting');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.setStatus('connected');
      if (this.activeRoomCode && this.playerId && this.sessionToken) {
        this.sendImmediate({
          type: 'room:join',
          code: this.activeRoomCode,
          playerId: this.playerId,
          sessionToken: this.sessionToken,
        });
      }
      const queued = [...this.pendingMessages];
      this.pendingMessages = [];
      for (const raw of queued) {
        ws.send(raw);
      }
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data));
        if (!msg || typeof msg !== 'object') return;

        switch (msg.type) {
          case 'rooms:list':
            if (Array.isArray(msg.rooms)) {
              this.callbacks.onRoomsList(msg.rooms as PublicRoomSummary[]);
            }
            break;

          case 'room:joined':
            if (typeof msg.playerId === 'string' && typeof msg.sessionToken === 'string') {
              this.playerId = msg.playerId;
              this.sessionToken = msg.sessionToken;
            }
            if (msg.room) {
              const room = msg.room as RoomSnapshot;
              this.activeRoomCode = room.code;
              this.callbacks.onRoomUpdate(room, this.playerId);
            }
            break;

          case 'room:state':
            if (msg.room) {
              const room = msg.room as RoomSnapshot;
              this.activeRoomCode = room.code;
              this.callbacks.onRoomUpdate(room, this.playerId);
            }
            break;

          case 'room:draft':
            if (msg.draft) {
              this.callbacks.onDraftReceived(msg.draft as MpDraftPayload);
            }
            break;

          case 'race:start':
            if (msg.mapId && msg.state) {
              this.callbacks.onRaceStart(msg.mapId as MapId, msg.state as MpRaceState);
            }
            break;

          case 'race:state':
            if (msg.state) {
              this.callbacks.onRaceState(msg.state as MpRaceState);
            }
            break;

          case 'race:events':
            if (Array.isArray(msg.events)) {
              this.callbacks.onRaceEvents(msg.events as SimulationEvent[]);
            }
            break;

          case 'race:finished':
            if (Array.isArray(msg.standings) && msg.room) {
              const logs = Array.isArray(msg.abilityLogs)
                ? (msg.abilityLogs as AbilityCastRecord[])
                : Array.isArray((msg.room as RoomSnapshot).abilityLogs)
                  ? ((msg.room as RoomSnapshot).abilityLogs ?? [])
                  : [];
              this.callbacks.onRaceFinished(
                msg.standings as CarStanding[],
                msg.room as RoomSnapshot,
                logs
              );
            }
            break;

          case 'room:kicked':
            this.activeRoomCode = null;
            this.playerId = '';
            this.sessionToken = '';
            this.callbacks.onKicked?.(
              typeof msg.message === 'string'
                ? msg.message
                : 'You were kicked from the party by the host.'
            );
            break;

          case 'error':
            if (typeof msg.message === 'string') {
              this.callbacks.onError(msg.message);
            }
            break;
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.setStatus('disconnected');
      if (!this.intentionalClose && this.activeRoomCode) {
        if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, 1200);
      }
    };

    ws.onerror = () => {
      // Handled by onclose reconnect flow
    };
  }

  public disconnect(): void {
    this.intentionalClose = true;
    this.activeRoomCode = null;
    this.playerId = '';
    this.sessionToken = '';
    this.pendingMessages = [];
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  private setStatus(status: MpConnectionStatus): void {
    this.status = status;
    this.callbacks.onStatusChange(status);
  }

  private sendImmediate(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private send(payload: unknown): void {
    const raw = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(raw);
      return;
    }
    this.pendingMessages.push(raw);
    this.connect();
  }

  public requestRoomsList(): void {
    this.send({ type: 'rooms:list' });
  }

  public createRoom(params: {
    playerName: string;
    liveryId: string;
    customLivery?: CustomLiveryData | null;
    carModel?: CarModelId;
    mode: GameMode;
    matchMode?: PartyMatchMode;
    mapId: MapId;
    fillAiBots: boolean;
  }): void {
    this.send({ type: 'room:create', ...params });
  }

  public joinRoom(params: {
    code: string;
    playerName: string;
    liveryId: string;
    customLivery?: CustomLiveryData | null;
    carModel?: CarModelId;
  }): void {
    this.send({ type: 'room:join', ...params });
  }

  public leaveRoom(): void {
    this.activeRoomCode = null;
    this.playerId = '';
    this.sessionToken = '';
    this.sendImmediate({ type: 'room:leave' });
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'room:ready', ready });
  }

  public updateProfile(
    playerName: string,
    liveryId: string,
    customLivery?: CustomLiveryData | null,
    carModel?: CarModelId
  ): void {
    this.send({ type: 'room:profile', playerName, liveryId, customLivery, carModel });
  }

  public updateRoomSettings(settings: {
    mode?: GameMode;
    matchMode?: PartyMatchMode;
    mapId?: MapId;
    fillAiBots?: boolean;
  }): void {
    this.send({ type: 'room:settings', ...settings });
  }

  public kickPlayer(targetPlayerId: string): void {
    this.send({ type: 'room:kick', targetPlayerId });
  }

  public setPlayerTeam(targetPlayerId: string, team: TeamSide): void {
    this.send({ type: 'room:set_team', targetPlayerId, team });
  }

  public startRoomRace(): void {
    this.send({ type: 'room:start' });
  }

  public pickDraftCard(cardId: CardId, replaceSlotIndex?: number): void {
    this.send({ type: 'draft:pick', cardId, replaceSlotIndex });
  }

  public sendRaceInput(input: InputState): void {
    this.sendImmediate({ type: 'race:input', input });
  }

  public requestNextRound(): void {
    this.send({ type: 'room:next_round' });
  }
}
