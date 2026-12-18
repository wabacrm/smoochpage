import { compressImageToDataUrl } from '../../utils/codec';
import type { UploadResult } from './PackageFrame';

type Item = { file: Blob; field?: string; url?: string };
// Local object URLs aren't accessible to the opaque sandbox. Give it only
// a small preview. Retain the original here for authenticated upload.
export class GuestMedia {
  private items = new Map<string, Item>();
  private processing = 0;

  async add(file: Blob, field?: string): Promise<UploadResult> {
    if (this.items.size + this.processing >= 16) {
      return { ok: false, error: 'Guest photo limit reached. Keep the current photos to continue.' };
    }
    this.processing++;
    try {
      let preview = '';
      for (const size of [360, 240, 160]) {
        preview = await compressImageToDataUrl(new File([file], 'photo', { type: file.type }), size, 0.6);
        if (preview.length <= 32000) break;
      }
      if (preview.length > 32000) return {ok: false, error: 'Please choose a smaller photo.'};
      const url = preview + '#' + crypto.randomUUID();
      this.items.set(url, { file, field });
      return { ok: true, url };
    } finally {
      this.processing--;
    }
  }

  async resolve(payload: Record<string, unknown>, upload: (file: Blob, field?: string) => Promise<UploadResult>) {
    // Upload only exact references returned to this frame, once across checkout retries.
    const json = JSON.stringify(payload);
    for (const [ref, item] of this.items) {
      if (item.url || !json.includes(JSON.stringify(ref))) continue;
      const result = await upload(item.file, item.field);
      if (!result.ok || !result.url) throw new Error(result.error || 'Photo upload failed.');
      item.url = result.url;
    }
    return JSON.parse(json, (_, value) =>
      typeof value === 'string' ? this.items.get(value)?.url ?? value : value);
  }
}
