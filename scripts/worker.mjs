import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

// Incluye también los módulos diferidos de Excel y PDF para su primer uso sin red.
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map(
    (entry) =>
      entry.parentPath.slice(4).replace(/^\//, '') + (entry.parentPath === 'dist' ? '' : '/') + entry.name,
  )
const source = await readFile('scripts/sw.js', 'utf8')
const hash = createHash('sha256').update(source)
for (const file of files.sort()) hash.update(file).update(await readFile('dist/' + file))
await writeFile(
  'dist/sw.js',
  source
    .replace('__VERSION__', hash.digest('hex').slice(0, 16))
    .replace('__FILES__', JSON.stringify(files)),
)
