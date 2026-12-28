import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// Explicit allowlist. No server files, credentials or SQLite data are published.
const out = 'dist'
await mkdir(out, { recursive: true })
await writeFile(join(out, '.nojekyll'), '')
for (const name of [
  'index.html', 'officer.html', 'style.css', 'theme.css', 'desk.css',
  'workspace.css', 'officer.css', 'walkthrough.js', 'studio.js',
  'app.js', 'assistant-ui.js', 'officer.js', 'sale.js', 'figures.js', 'account.js'
]) {
  const source = await readFile(join('public', name), 'utf8')
  const relative = source
    .replace('<html lang="en">', '<html lang="en" data-preview>')
    .replaceAll('href="/officer"', 'href="./officer.html"')
    .replaceAll('href="/', 'href="./')
    .replaceAll('src="/', 'src="./')
    .replaceAll('url(/', 'url(./')
  await writeFile(join(out, name), relative)
}
for (const name of [
  'plans.js', 'pages.js', 'customer.js', 'assistant.js', 'claim-core.js', 'issuance.js', 'records.js'
]) {
  await copyFile(name, join(out, name))
}
await copyFile('public/kitten.png', join(out, 'kitten.png'))
for (const name of ['fraunces', 'dm-sans']) {
  const root = join('node_modules/@fontsource-variable', name)
  await copyFile(join(root, 'files', name + '-latin-wght-normal.woff2'), join(out, name + '.woff2'))
  await copyFile(join(root, 'LICENSE'), join(out, name + '-LICENSE.txt'))
}
const nunito = 'node_modules/@fontsource-variable/nunito'
await copyFile(join(nunito, 'files/nunito-latin-wght-normal.woff2'), join(out, 'nunito.woff2'))
await copyFile(join(nunito, 'LICENSE'), join(out, 'NUNITO-LICENSE.txt'))
const font = 'node_modules/@fontsource/ibm-plex-mono'
await copyFile(join(font, 'files/ibm-plex-mono-latin-400-normal.woff2'), join(out, 'mono.woff2'))
await copyFile(join(font, 'LICENSE'), join(out, 'FONT-LICENSE.txt'))
console.log('Built GitHub Pages demo in dist/')
