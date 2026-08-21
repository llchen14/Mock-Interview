// 图片 OCR 识别（使用 Tesseract.js，首次使用中文识别需联网下载语言包）
async function ocrImage(dataUrl, lang = 'chi_sim+eng') {
  const { createWorker } = require('tesseract.js');
  const m = dataUrl.match(/^data:(image\/[a-zA-Z+]+);base64,/);
  if (!m) throw new Error('无效的图片数据');
  const base64 = dataUrl.slice(m[0].length);
  const buf = Buffer.from(base64, 'base64');

  let worker;
  try {
    worker = await createWorker(lang, 1, { logger: () => {} });
    const { data } = await worker.recognize(buf);
    return (data && data.text) || '';
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}

module.exports = { ocrImage };
