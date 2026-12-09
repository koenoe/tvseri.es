import Artwork
import Foundation
import Testing

/// The decoded pictures' memory: one budget sized to the device, no timer.
struct ArtworkMemoryTests {
    private static let gibibyte: UInt64 = 1 << 30
    private static let mebibyte = 1 << 20

    @Test func theSixteenGigabyteDuoKeepsOneGigabyteOfPictures() {
        #expect(ArtworkMemory.budget(physicalMemory: 16 * Self.gibibyte) == 1024 * Self.mebibyte)
    }

    @Test func smallerDevicesKeepASixteenthDownToAFloor() {
        #expect(ArtworkMemory.budget(physicalMemory: 8 * Self.gibibyte) == 512 * Self.mebibyte)
        #expect(ArtworkMemory.budget(physicalMemory: 6 * Self.gibibyte) == 384 * Self.mebibyte)
        #expect(ArtworkMemory.budget(physicalMemory: 2 * Self.gibibyte) == 256 * Self.mebibyte)
    }

    @Test func biggerMachinesStopAtOneGigabyte() {
        #expect(ArtworkMemory.budget(physicalMemory: 64 * Self.gibibyte) == 1024 * Self.mebibyte)
    }

    @Test func theSharedCacheUsesTheBudgetAndNeverExpires() {
        #expect(ArtworkMemory.costLimit == ArtworkMemory.budget(physicalMemory: ProcessInfo.processInfo.physicalMemory))
        #expect(!ArtworkMemory.expires)
    }
}
