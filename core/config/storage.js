import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs'
export const TMP_DIR = path.join(os.tmpdir(), 'fileforge')
fs.mkdirSync(TMP_DIR, { recursive: true })
