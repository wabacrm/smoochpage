// Lightweight CDP screencast -> mp4 recorder using Homebrew ffmpeg
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

async function startRecording(page, outDir, name = 'mobile-recording.mp4') {
  const framesDir = path.join(outDir, `_frames_${Date.now()}`);
  fs.mkdirSync(framesDir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  let idx = 0;
  let stopped = false;

  cdp.on('Page.screencastFrame', async ({ data, sessionId }) => {
    if (stopped) return;
    const num = String(idx++).padStart(5, '0');
    fs.writeFileSync(path.join(framesDir, `frame_${num}.jpg`), Buffer.from(data, 'base64'));
    try {
      await cdp.send('Page.screencastFrameAck', { sessionId });
    } catch {
      // ignore if closed
    }
  });

  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 80,
    maxWidth: 390,
    maxHeight: 844,
    everyNthFrame: 1,
  });

  return {
    async stop() {
      if (stopped) return null;
      stopped = true;
      try {
        await cdp.send('Page.stopScreencast');
        await cdp.detach();
      } catch {
        // ignore
      }
      const outFile = path.join(outDir, name);
      if (idx > 0) {
        try {
          execFileSync('/opt/homebrew/bin/ffmpeg', [
            '-y',
            '-framerate', '8',
            '-i', path.join(framesDir, 'frame_%05d.jpg'),
            '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
            '-c:v', 'libx264',
            '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart',
            outFile,
          ], { stdio: 'ignore' });
        } catch {
          // keep frames if ffmpeg fails
          return null;
        }
      }
      fs.rmSync(framesDir, { recursive: true, force: true });
      return fs.existsSync(outFile) ? outFile : null;
    },
  };
}

module.exports = { startRecording };
