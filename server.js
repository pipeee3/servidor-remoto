const WebSocket = require('ws')
const http = require('http')

const server = http.createServer()
const wss = new WebSocket.Server({ server })

let phoneClient = null
let pcClients = new Set()

wss.on('connection', (ws) => {

  ws.on('message', (rawMsg) => {
    let msg
    try { msg = JSON.parse(rawMsg) } catch { return }

    if (msg.type === 'register') {
      if (msg.role === 'phone') {
        phoneClient = ws
        ws.role = 'phone'
        broadcast(pcClients, { type: 'status', phone: 'connected' })
        safeSend(ws, { type: 'registered', role: 'phone' })
      } else if (msg.role === 'pc') {
        pcClients.add(ws)
        ws.role = 'pc'
        safeSend(ws, {
          type: 'status',
          phone: phoneClient && phoneClient.readyState === WebSocket.OPEN
            ? 'connected' : 'disconnected'
        })
      }
      return
    }

    if (msg.type === 'chat' && ws.role === 'phone') {
      broadcast(pcClients, { type: 'chat', from: 'phone', text: msg.text })
    }

    if (msg.type === 'chat' && ws.role === 'pc') {
      if (phoneClient && phoneClient.readyState === WebSocket.OPEN) {
        safeSend(phoneClient, { type: 'chat', from: 'pc', text: msg.text })
      }
      broadcast(pcClients, { type: 'chat', from: 'pc', text: msg.text })
    }

    if (msg.type === 'pc_command' && ws.role === 'pc') {
      if (phoneClient && phoneClient.readyState === WebSocket.OPEN) {
        safeSend(phoneClient, { type: 'pc_command', command: msg.command })
      }
    }

    if (msg.type === 'touch' && ws.role === 'pc') {
      if (phoneClient && phoneClient.readyState === WebSocket.OPEN) {
        safeSend(phoneClient, { type: 'touch', x: msg.x, y: msg.y })
      }
    }

    if (msg.type === 'swipe' && ws.role === 'pc') {
      if (phoneClient && phoneClient.readyState === WebSocket.OPEN) {
        safeSend(phoneClient, { type: 'swipe', x1: msg.x1, y1: msg.y1, x2: msg.x2, y2: msg.y2 })
      }
    }

    if (msg.type === 'phone_action' && ws.role === 'phone') {
      broadcast(pcClients, { type: 'phone_action', action: msg.action })
    }

    if (msg.type === 'screen' && ws.role === 'phone') {
      broadcast(pcClients, { type: 'screen', data: msg.data })
    }
  })

  ws.on('close', () => {
    if (ws.role === 'phone') {
      phoneClient = null
      broadcast(pcClients, { type: 'status', phone: 'disconnected' })
    } else if (ws.role === 'pc') {
      pcClients.delete(ws)
    }
  })
})

function safeSend(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN)
    ws.send(JSON.stringify(data))
}

function broadcast(clients, data) {
  const msg = JSON.stringify(data)
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) client.send(msg)
  }
}

const PORT = process.env.PORT || 8080
server.listen(PORT, () => console.log(`Servidor corriendo en puerto ${PORT}`))