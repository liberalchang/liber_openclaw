/**
 * 纯 TypeScript ITU-T G.711 μ-law → 16-bit PCM WAV（8 kHz / mono）。
 * 零 ffmpeg 依赖；解码表预计算，运行时仅查表。
 */
const BIAS = 0x84;
const CLIP = 32635;
/** 预计算 256 项 μ-law → Int16 PCM LUT */
function buildUlawDecodeTable() {
    const table = new Int16Array(256);
    for (let i = 0; i < 256; i++) {
        const u = ~i & 0xff;
        const sign = u & 0x80;
        const exponent = (u >> 4) & 0x07;
        const mantissa = u & 0x0f;
        let sample = ((mantissa << 3) + BIAS) << exponent;
        sample -= BIAS;
        if (sample > CLIP)
            sample = CLIP;
        table[i] = sign ? -sample : sample;
    }
    return table;
}
export const ULAW_DECODE_TABLE = buildUlawDecodeTable();
/** 将 μ-law 字节解码为 little-endian 16-bit PCM */
export function decodeUlawToPcm16(ulaw) {
    const out = Buffer.allocUnsafe(ulaw.length * 2);
    for (let i = 0; i < ulaw.length; i++) {
        out.writeInt16LE(ULAW_DECODE_TABLE[ulaw[i]], i * 2);
    }
    return out;
}
/** 写入标准 44 字节 RIFF/WAV 头 + PCM 数据 */
export function wrapPcm16MonoToWav(pcm, sampleRateHz = 8000) {
    const dataSize = pcm.length;
    const header = Buffer.alloc(44);
    header.write("RIFF", 0, "ascii");
    header.writeUInt32LE(36 + dataSize, 4);
    header.write("WAVE", 8, "ascii");
    header.write("fmt ", 12, "ascii");
    header.writeUInt32LE(16, 16); // PCM fmt chunk size
    header.writeUInt16LE(1, 20); // audio format = PCM
    header.writeUInt16LE(1, 22); // channels
    header.writeUInt32LE(sampleRateHz, 24);
    header.writeUInt32LE(sampleRateHz * 2, 28); // byte rate
    header.writeUInt16LE(2, 32); // block align
    header.writeUInt16LE(16, 34); // bits per sample
    header.write("data", 36, "ascii");
    header.writeUInt32LE(dataSize, 40);
    return Buffer.concat([header, pcm]);
}
/** 8 kHz g711_ulaw → 8 kHz 16-bit mono WAV */
export function ulawToWav(ulaw, sampleRateHz = 8000) {
    return wrapPcm16MonoToWav(decodeUlawToPcm16(ulaw), sampleRateHz);
}
/** 将 Int16 PCM 样本编码为 μ-law（单测/联调用） */
export function encodePcm16SampleToUlaw(sample) {
    let s = sample;
    let sign = 0;
    if (s < 0) {
        sign = 0x80;
        s = -s;
    }
    if (s > CLIP)
        s = CLIP;
    s += BIAS;
    let exponent = 7;
    for (let expMask = 0x4000; (s & expMask) === 0 && exponent > 0; exponent--, expMask >>= 1) {
        /* find exponent */
    }
    const mantissa = (s >> (exponent + 3)) & 0x0f;
    return ~(sign | (exponent << 4) | mantissa) & 0xff;
}
export function encodePcm16ToUlaw(pcm) {
    const out = Buffer.allocUnsafe(pcm.length / 2);
    for (let i = 0; i < out.length; i++) {
        out[i] = encodePcm16SampleToUlaw(pcm.readInt16LE(i * 2));
    }
    return out;
}
//# sourceMappingURL=ulaw-to-wav.js.map