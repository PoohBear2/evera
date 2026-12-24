/**
 * Fetches Evera's reading voice into assets/voice. The files are too large for git, so they are not in the
 * repository: run `npm run voice` once after cloning. Cloud builds run it by themselves (eas-build-post-install).
 *
 * The voice is Kokoro-82M (Apache 2.0), prepared for phones by Software Mansion. The version is pinned and every
 * file is checked against its SHA-256, so a build can never pick up anything else.
 */
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const FROM = 'https://huggingface.co/software-mansion/Kokoro-82M-ExecuTorch/resolve/v1.0.0';
const TO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'voice');

// name here, path there, bytes, sha256
const FILES = [
  ['synthesizer.pte', 'xnnpack/standard/synthesizer_std_xnnpack_fp32.pte', 272463344, '1f4ce2b8dcf396b1bc0125d7dbccadd79a4c3dc104bb8776dbcc85c482bcd000'],
  ['durations.pte', 'xnnpack/standard/duration_predictor_std_xnnpack_fp32.pte', 59307208, '781a6e6de5c13cf2c97c4a486c766c92c107ff8ac99d7ae8e991bfb81d701334'],
  ['us-sounds.pte', 'phonemizer/en-us/phonemizer_en_us.pte', 7128528, '3b066bc3188d2541b8f991005bfef0936e3b4fc2d27755bf788712e35dc951d1'],
  ['us-words.bin', 'phonemizer/en-us/lexicon.json', 6254348, 'b29e9c13190cf211979e8d9c38258cc1cb8e701e5ca1102a0c1f00acd4f55f8e'],
  ['gb-sounds.pte', 'phonemizer/en-gb/phonemizer_en_gb.pte', 7128528, '6dc0439d20429194234d2acd4b171328e6dc35d5bfe036c023492878591e468b'],
  ['gb-words.bin', 'phonemizer/en-gb/lexicon.json', 6664571, 'f4ad98b7725c681be79df533288e20df71db40a89d0cfdead2192f0d61449399'],
  ['grammar.bin', 'phonemizer/en-us/tags.json', 2161196, '028f7d6a0ee7638d91fab27ef8809c0b36de312e6409b6b8e844bffd0871e3e7'],
  ['aurora.bin', 'voices/af_heart.bin', 522240, 'd583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b'],
  ['isla.bin', 'voices/bf_emma.bin', 522240, '669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73'],
  ['wren.bin', 'voices/af_river.bin', 522240, '00a2bcf82b1d86e8f19902ede58c65ccf6c0e43b44b7d74fad54e5d8933c9c30'],
  ['rio.bin', 'voices/af_sarah.bin', 522240, '4409fbc125afabacc615d94db5398d847006a737b0247d6892b7a9a0007a2f0a'],
  ['sol.bin', 'voices/bm_daniel.bin', 522240, '6b3194bbceffb746733cbc22c8f593dd44e401a71d53895a2dca891bc595a1e8'],
  ['atlas.bin', 'voices/am_michael.bin', 522240, '1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1'],
];

async function sha256(file) {
  const hash = createHash('sha256');
  await pipeline(createReadStream(file), hash);
  return hash.digest('hex');
}

const good = async (file, bytes, sha) => {
  try {
    return (await stat(file)).size === bytes && (await sha256(file)) === sha;
  } catch {
    return false;
  }
};

async function fetchOne([name, from, bytes, sha]) {
  const file = path.join(TO, name);
  if (await good(file, bytes, sha)) return;
  const part = `${file}.part`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${FROM}/${from}`);
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      await pipeline(Readable.fromWeb(res.body), createWriteStream(part));
      if (!(await good(part, bytes, sha))) throw new Error('the file does not match its fingerprint');
      await rename(part, file);
      console.log(`voice: ${name}`);
      return;
    } catch (e) {
      await rm(part, { force: true });
      if (attempt === 3) throw new Error(`Could not fetch ${name}: ${e.message}`);
    }
  }
}

await mkdir(TO, { recursive: true });
await Promise.all(FILES.map(fetchOne));
console.log('voice: ready');
