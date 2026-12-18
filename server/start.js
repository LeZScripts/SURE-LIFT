import { createLiftServer } from './api.js'

const port = Number(process.env.PORT || 3000)
const server = createLiftServer()
server.on("error", error => {
  if (error.code !== "EPERM") throw error
  console.warn("Port access denied. API unavailable. Generating offline preview.")
  process.exitCode = 1
  import("./preview.js")
})
server.listen(port, '127.0.0.1', () => {
  console.log('LIFT running at http://127.0.0.1:' + port)
})
