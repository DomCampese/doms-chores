import { DurableObject } from 'cloudflare:workers'

/** The browser sends this and its token in place of a header, which WebSockets cannot have. */
export const LIVE_PROTOCOL = 'doms-chores'

/** Holds a socket for each open board. It sleeps between messages, so an idle board costs nothing. */
export class House extends DurableObject<Env> {
  fetch() {
    const { 0: client, 1: server } = new WebSocketPair()
    this.ctx.acceptWebSocket(server)
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': LIVE_PROTOCOL },
    })
  }

  announceChange() {
    for (const socket of this.ctx.getWebSockets()) socket.send('changed')
  }

  webSocketClose(socket: WebSocket) {
    socket.close()
  }
}

export const liveHouse = (env: Env, id: string) => env.HOUSE.getByName(id)
