/**
 * 纯 TypeScript ITU-T G.711 μ-law → 16-bit PCM WAV（8 kHz / mono）。
 * 零 ffmpeg 依赖；解码表预计算，运行时仅查表。
 */
export declare const ULAW_DECODE_TABLE: Int16Array<ArrayBufferLike>;
/** 将 μ-law 字节解码为 little-endian 16-bit PCM */
export declare function decodeUlawToPcm16(ulaw: Buffer): Buffer;
/** 写入标准 44 字节 RIFF/WAV 头 + PCM 数据 */
export declare function wrapPcm16MonoToWav(pcm: Buffer, sampleRateHz?: number): Buffer;
/** 8 kHz g711_ulaw → 8 kHz 16-bit mono WAV */
export declare function ulawToWav(ulaw: Buffer, sampleRateHz?: number): Buffer;
/** 将 Int16 PCM 样本编码为 μ-law（单测/联调用） */
export declare function encodePcm16SampleToUlaw(sample: number): number;
export declare function encodePcm16ToUlaw(pcm: Buffer): Buffer;
//# sourceMappingURL=ulaw-to-wav.d.ts.map