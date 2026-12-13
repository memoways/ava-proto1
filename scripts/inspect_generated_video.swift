// Local check of a generated cinematic, before it is filed in Notion.
// Writes a contact sheet of 12 frames spread over the whole video, plus start, middle and end, and prints the audio level of each half second.
// Three frames alone miss a camera that leaves the subject, so read the sheet first.
// The levels show whether a gunshot is there (a sharp early peak) and how loud the ambience is.
// They cannot tell music or speech apart from ambience: a human still listens.
//
// Usage: swift scripts/inspect_generated_video.swift VIDEO.mp4 OUTPUT_DIR
import AVFoundation
import AppKit

let args = CommandLine.arguments
guard args.count == 3 else {
  print("usage: swift inspect_generated_video.swift VIDEO.mp4 OUTPUT_DIR")
  exit(2)
}
let videoURL = URL(fileURLWithPath: args[1])
let outputDir = URL(fileURLWithPath: args[2], isDirectory: true)
let name = videoURL.deletingPathExtension().lastPathComponent
try FileManager.default.createDirectory(at: outputDir, withIntermediateDirectories: true)

let asset = AVURLAsset(url: videoURL)
let duration = try await asset.load(.duration).seconds

let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.requestedTimeToleranceBefore = CMTime(seconds: 0.05, preferredTimescale: 600)
generator.requestedTimeToleranceAfter = CMTime(seconds: 0.05, preferredTimescale: 600)

for (label, time) in [("start", 0.0), ("middle", duration / 2), ("end", max(0, duration - 0.1))] {
  let image = try await generator.image(at: CMTime(seconds: time, preferredTimescale: 600)).image
  let data = NSBitmapImageRep(cgImage: image).representation(using: .jpeg, properties: [.compressionFactor: 0.8])!
  let file = outputDir.appendingPathComponent("\(name)_\(label).jpg")
  try data.write(to: file)
  print("frame \(label) \(image.width)x\(image.height) \(file.path)")
}

let (columns, rows, cellWidth, cellHeight) = (3, 4, 640, 360)
let sheet = NSImage(size: NSSize(width: columns * cellWidth, height: rows * cellHeight))
var cells: [(CGImage, Double)] = []
for index in 0..<(columns * rows) {
  let time = max(0, duration - 0.1) * Double(index) / Double(columns * rows - 1)
  cells.append((try await generator.image(at: CMTime(seconds: time, preferredTimescale: 600)).image, time))
}
sheet.lockFocus()
for (index, (image, time)) in cells.enumerated() {
  let rect = NSRect(
    x: (index % columns) * cellWidth, y: (rows - 1 - index / columns) * cellHeight,
    width: cellWidth, height: cellHeight)
  NSImage(cgImage: image, size: rect.size).draw(in: rect)
  String(format: "%.1f s", time).draw(
    at: NSPoint(x: rect.minX + 8, y: rect.minY + 8),
    withAttributes: [.foregroundColor: NSColor.yellow, .font: NSFont.boldSystemFont(ofSize: 24)])
}
sheet.unlockFocus()
let sheetData = NSBitmapImageRep(data: sheet.tiffRepresentation!)!
  .representation(using: .jpeg, properties: [.compressionFactor: 0.8])!
let sheetFile = outputDir.appendingPathComponent("\(name)_sheet.jpg")
try sheetData.write(to: sheetFile)
print("sheet \(sheetFile.path)")
print(String(format: "duration %.2f s", duration))

guard let track = try await asset.loadTracks(withMediaType: .audio).first else {
  print("audio: none")
  exit(0)
}
let rate = 48_000.0
let reader = try AVAssetReader(asset: asset)
let output = AVAssetReaderTrackOutput(
  track: track,
  outputSettings: [
    AVFormatIDKey: kAudioFormatLinearPCM,
    AVSampleRateKey: rate,
    AVNumberOfChannelsKey: 1,
    AVLinearPCMBitDepthKey: 32,
    AVLinearPCMIsFloatKey: true,
    AVLinearPCMIsBigEndianKey: false,
    AVLinearPCMIsNonInterleaved: false,
  ])
reader.add(output)
guard reader.startReading() else {
  print("audio: unreadable")
  exit(1)
}

var samples: [Float] = []
while let buffer = output.copyNextSampleBuffer(), let block = CMSampleBufferGetDataBuffer(buffer) {
  let length = CMBlockBufferGetDataLength(block)
  var chunk = [Float](repeating: 0, count: length / MemoryLayout<Float>.size)
  _ = chunk.withUnsafeMutableBytes {
    CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: length, destination: $0.baseAddress!)
  }
  samples += chunk
}

func decibels(_ value: Float) -> Float { value > 0 ? 20 * log10(value) : -120 }
let window = Int(rate / 2)
print("audio dBFS per half second (rms / peak):")
for start in stride(from: 0, to: samples.count, by: window) {
  let slice = samples[start..<min(start + window, samples.count)]
  let rms = sqrt(slice.reduce(0) { $0 + $1 * $1 } / Float(slice.count))
  let peak = slice.reduce(0) { max($0, abs($1)) }
  print(String(format: "  %4.1f s  %6.1f / %6.1f", Double(start) / rate, decibels(rms), decibels(peak)))
}
