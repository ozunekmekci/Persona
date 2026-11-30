import { writeFile } from 'node:fs/promises';

const title = process.argv.slice(2).join(' ').trim();
const slug = title.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '')
  .replaceAll('ı', 'i').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
if (!slug) {
  console.error('Kullanım: npm run yazi -- "Yazının başlığı"');
  process.exit(1);
}
const path = `content/yazilar/${slug}.md`;
const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
const meta = { baslik: title, ozet: '', tarih: date, kategori: 'Notlar', taslak: true };
try {
  await writeFile(path, `---\n${JSON.stringify(meta, null, 2)}\n---\n\n`, { flag: 'wx' });
  console.log(`${path} hazır. Özeti ve metni yaz. Gazeteye almak için "taslak" değerini false yap ve npm run build çalıştır.`);
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.error(`Dosya zaten var: ${path}`);
  process.exitCode = 1;
}
