import { cp, rm } from 'node:fs/promises'

await rm('dist', { recursive: true, force: true })
await cp('pharmacy-management-system/frontend/dist', 'dist', { recursive: true })
