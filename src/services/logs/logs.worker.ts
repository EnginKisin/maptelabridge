import { presentLogs } from './present'
self.onmessage = (event: MessageEvent<string>) => self.postMessage(presentLogs(event.data))
