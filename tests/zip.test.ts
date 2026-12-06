import { describe, expect, it } from "vitest";
import { crc32, createZip, readZip, zipEntryText, zipText } from "@/data/zip";

const encoder = new TextEncoder();

describe("zip codec", () => {
  it("computes the reference CRC32", () => {
    expect(crc32(encoder.encode("123456789"))).toBe(0xcbf43926);
  });

  it("round-trips text, unicode names and binary data", () => {
    const binary = new Uint8Array([0, 1, 2, 250, 255]);
    const archive = createZip([
      zipText("manifest.json", '{"format":"test"}'),
      zipText("students.ndjson", '{"id":"1"}\n{"id":"2"}\n'),
      zipText("मराठी-नोंद.txt", "नमस्कार"),
      { name: "binary.bin", data: binary },
    ]);
    const entries = readZip(archive);
    expect(entries.map((e) => e.name)).toEqual([
      "manifest.json",
      "students.ndjson",
      "मराठी-नोंद.txt",
      "binary.bin",
    ]);
    expect(zipEntryText(entries[1])).toBe('{"id":"1"}\n{"id":"2"}\n');
    expect(entries[3].data).toEqual(binary);
  });

  it("round-trips an empty archive", () => {
    expect(readZip(createZip([]))).toEqual([]);
  });

  it("rejects data that is not a zip", () => {
    expect(() => readZip(encoder.encode("definitely not a zip file"))).toThrow(/ZIP/);
  });
});
