declare module "discord-rpc" {
  export interface Presence {
    state?: string;
    details?: string;
    startTimestamp?: number | Date;
    endTimestamp?: number | Date;
    largeImageKey?: string;
    smallImageKey?: string;
    largeImageText?: string;
    smallImageText?: string;
    instance?: boolean;
  }

  export class Client {
    constructor(options: { transport: "ipc" | "websocket" });
    on(event: string, listener: (...args: unknown[]) => void): this;
    login(options: { clientId: string }): Promise<Client>;
    setActivity(args: Presence, pid?: number): Promise<unknown>;
    clearActivity(pid?: number): Promise<unknown>;
    destroy(): Promise<void>;
  }
}
