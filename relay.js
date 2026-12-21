import { DurableObject } from 'cloudflare:workers';

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/favicon.ico') return new Response(null, {status:204});
    const match = /^\/pair\/(deck|cue)\/(\d{10})$/.exec(url.pathname);
    if (!match || request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
        request.headers.get('Origin') !== url.origin) return new Response(null, {status:403});
    return env.ROOMS.getByName(match[2]).fetch(request);
  }
};

// One temporary pair. No slide history or notes are stored.
export class PairRoom extends DurableObject {
  fetch(request) {
    const role = new URL(request.url).pathname.split('/')[2];
    const [client, server] = Object.values(new WebSocketPair());
    const occupied = this.peer(role);
    this.ctx.acceptWebSocket(server, [role]);
    server.serializeAttachment(Date.now());
    if (occupied && Date.now() - occupied.deserializeAttachment() < 16000) {
      server.close(4001, 'Busy');
    } else {
      occupied?.close(4002, 'Stale');
      const other = this.peer(role === 'deck' ? 'cue' : 'deck');
      if (other) {
        this.peer('deck').send('snapshot');
      } else server.send('waiting');
    }
    return new Response(null, {status:101, webSocket:client});
  }

  peer(role) {
    return this.ctx.getWebSockets(role).find(socket => socket.readyState === 1);
  }

  webSocketMessage(socket, data) {
    socket.serializeAttachment(Date.now());
    if (data === 'ping') return socket.send('pong');
    if (typeof data !== 'string' || !/^\[\d{1,2},\d\]$/.test(data)) return;
    const deck = this.peer('deck'), cue = this.peer('cue');
    if (!deck || !cue || (socket !== deck && socket !== cue)) return;
    // Both peers consume the same ordered stream, even on simultaneous clicks.
    socket.send('ack');
    (socket === deck ? cue : deck).send(data);
  }

  webSocketClose(socket) {
    socket.close(1000, 'Closed');
    const [role] = this.ctx.getTags(socket);
    if (!this.peer(role)) this.peer(role === 'deck' ? 'cue' : 'deck')?.send('waiting');
  }
  webSocketError(socket) { socket.close(1011, 'Disconnected'); }
}
