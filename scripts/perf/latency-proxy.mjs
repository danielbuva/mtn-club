// A local HTTP proxy in front of the sandbox Supabase API that adds a fixed
// delay to every request and counts them, so measurements reflect the round
// trips a hosted deployment pays between the app and Supabase.
//
//   node scripts/perf/latency-proxy.mjs [listenPort=55699] [delayMs=15]
//
// GET /__perf/stats returns counts since the last POST /__perf/reset.
import http from 'node:http'

const listen = Number(process.argv[2] ?? 55699)
const delay = Number(process.argv[3] ?? 15)
const target = { host: '127.0.0.1', port: 55621 }

let stats = { total: 0, auth: 0, rest: 0, rpc: 0, storage: 0, other: 0 }
const classify = url =>
  url.startsWith('/auth/')
    ? 'auth'
    : url.startsWith('/rest/v1/rpc/')
      ? 'rpc'
      : url.startsWith('/rest/')
        ? 'rest'
        : url.startsWith('/storage/')
          ? 'storage'
          : 'other'

http
  .createServer((req, res) => {
    if (req.url === '/__perf/stats') {
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(stats))
      return
    }
    if (req.url === '/__perf/reset') {
      stats = { total: 0, auth: 0, rest: 0, rpc: 0, storage: 0, other: 0 }
      res.end('ok')
      return
    }
    stats.total++
    stats[classify(req.url ?? '')]++
    setTimeout(() => {
      const upstream = http.request(
        { ...target, method: req.method, path: req.url, headers: req.headers },
        response => {
          res.writeHead(response.statusCode ?? 502, response.headers)
          response.pipe(res)
        },
      )
      upstream.on('error', () => {
        res.writeHead(502)
        res.end()
      })
      req.pipe(upstream)
    }, delay)
  })
  .listen(listen, '127.0.0.1', () =>
    console.log(`latency proxy :${listen} -> :${target.port} (+${delay}ms)`),
  )
