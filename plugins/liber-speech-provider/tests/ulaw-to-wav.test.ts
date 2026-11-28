import { describe, expect, it } from "vitest";
import {
  decodeUlawToPcm16,
  encodePcm16SampleToUlaw,
  encodePcm16ToUlaw,
  ulawToWav,
  ULAW_DECODE_TABLE,
} from "../src/audio/ulaw-to-wav.js";

describe("ulaw-to-wav", () => {
  it("LUT 覆盖 256 项", () => {
    expect(ULAW_DECODE_TABLE.length).toBe(256);
  });

  it("静音 0xFF/0x7F 解码接近 0", () => {
    expect(Math.abs(ULAW_DECODE_TABLE[0xff]!)).toBeLessThan(10);
    expect(Math.abs(ULAW_DECODE_TABLE[0x7f]!)).toBeLessThan(10);
  });

  it("输出合法 44 字节 RIFF/WAV 头（8kHz/1ch/16bit）", () => {
    const ulaw = Buffer.alloc(8000, 0xff); // 1s silence
    const wav = ulawToWav(ulaw);
    expect(wav.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(wav.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(wav.subarray(12, 16).toString("ascii")).toBe("fmt ");
    expect(wav.readUInt16LE(20)).toBe(1); // PCM
    expect(wav.readUInt16LE(22)).toBe(1); // mono
    expect(wav.readUInt32LE(24)).toBe(8000);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.readUInt32LE(40)).toBe(16000); // data size
    expect(wav.length).toBe(44 + 16000);
  });

  it("多 chunk 拼接后解码长度正确", () => {
    const a = Buffer.alloc(100, 0xff);
    const b = Buffer.alloc(200, 0x7f);
    const pcm = decodeUlawToPcm16(Buffer.concat([a, b]));
    expect(pcm.length).toBe(600);
  });

  it("往返：PCM → μ-law → PCM 保持符号与量级", () => {
    const samples = Buffer.alloc(8);
    samples.writeInt16LE(0, 0);
    samples.writeInt16LE(12000, 2);
    samples.writeInt16LE(-12000, 4);
    samples.writeInt16LE(30000, 6);
    const ulaw = encodePcm16ToUlaw(samples);
    const back = decodeUlawToPcm16(ulaw);
    expect(Math.abs(back.readInt16LE(0))).toBeLessThan(50);
    expect(back.readInt16LE(2)).toBeGreaterThan(8000);
    expect(back.readInt16LE(4)).toBeLessThan(-8000);
  });

  it("满幅编码不抛错", () => {
    expect(encodePcm16SampleToUlaw(32767)).toBeGreaterThanOrEqual(0);
    expect(encodePcm16SampleToUlaw(-32768)).toBeGreaterThanOrEqual(0);
  });
});
