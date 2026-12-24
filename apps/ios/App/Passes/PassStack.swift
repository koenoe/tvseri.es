import SwiftUI

/// The passes in the member's own order, each a whole pass with the next
/// over all but its head, the last one whole. Pressing one opens it
/// (`onOpen`); nothing here is ever reordered. On its way to the top a pass
/// keeps its place in the pile (`PassTravel`): it comes out from under the
/// ones after it as they leave.
struct PassStack<Zone: View>: View {
    /// In the member's own order
    let faces: [PassFace]
    /// Passes being issued
    var issuing: Set<PassFace.ID> = []
    /// How far below its place a new pass starts its rise
    var riseFrom: CGFloat = 240
    var onOpen: ((PassFace.ID) -> Void)?
    /// A pass's right-slot button
    var onSlot: ((PassFace.ID) -> Void)?
    @ViewBuilder let zone: (PassFace) -> Zone

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.passFlight) private var flight
    /// Its own where nothing opens (the welcome); in Settings the driver's
    @State private var ownHeights = PassHeights()
    /// Measured at least once: the stand-in height before it never slides
    @State private var isMeasured = false
    /// Passes already in the stack: any other appearing was just issued
    @State private var settled: Set<PassFace.ID>?
    /// Faces made so far under the last pass: nobody sees them until their
    /// pass opens, so they come one a frame once the screen is at rest, not
    /// in its push (18 Dec: 40 to 60 ms frames held tall's). Until then a
    /// zone holds its own room (`passFaceWaits`). A pass opened before its
    /// turn has its face at once, and the one it rises away from
    @State private var made = 0
    @State private var isAtRest = false

    var body: some View {
        let step = PassHead.height(at: typeSize)
        let ids = faces.map(\.id)
        // Each one's is known: with the last pass gone the one before it
        // has the rows under it at once (18 Dec: they stood over it)
        let lastHeight = ids.last.map { heights[$0].atRest } ?? PassHead.unmeasured
        ZStack(alignment: .top) {
            ForEach(Array(faces.enumerated()), id: \.element.id) { index, face in
                let after = faces.count - 1 - index
                pass(face, isLast: after == 0, isMade: after == 0 || index < made || isOpening(index, of: ids))
                    // The head's line of the next pass hides where this one
                    // ends: never past the last one's straight sides
                    .modifier(PassTravel(id: face.id, index: index, cover: after == 0 ? nil : CGFloat(after) * step + lastHeight - PassGround.radius, last: (faces.count - 1, faces.last?.id ?? "")))
                    .offset(y: CGFloat(index) * step)
                    .zIndex(Double(index))
                    .transition(.passIssue(from: riseFrom))
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: CGFloat(max(0, faces.count - 1)) * step + lastHeight, alignment: .top)
        .animation(isMeasured && !reduceMotion ? PassMotion.move : nil, value: lastHeight)
        .onGeometryChange(for: CGPoint.self) { $0.frame(in: .named(PassFlightDriver.space)).origin } action: { flight?.measured(stack: $0) }
        .onAppear { settled = settled ?? Set(ids) }
        .onPresentationSettled(after: SettingsMotion.slide) { isAtRest = true }
        .task(id: Making(count: ids.count, isAtRest: isAtRest)) {
            while isAtRest, made < ids.count {
                try? await Task.sleep(for: .milliseconds(16))
                guard !Task.isCancelled else { return }
                made += 1
            }
        }
        .onChange(of: step, initial: true) { flight?.measured(step: $1) }
        .onChange(of: ids) { _, now in
            // After this frame: a pass appearing now lights first
            Task { @MainActor in settled = Set(now) }
        }
    }

    private func isOpening(_ index: Int, of ids: [String]) -> Bool {
        guard let pages = flight?.pages, !pages.isEmpty else { return false }
        return pages.contains(ids[index]) || (index + 1 < ids.count && pages.contains(ids[index + 1]))
    }

    private struct Making: Equatable {
        let count: Int
        let isAtRest: Bool
    }

    private var heights: PassHeights { flight?.heights ?? ownHeights }

    private func pass(_ face: PassFace, isLast: Bool, isMade: Bool) -> some View {
        Pass(
            face: face,
            isCovered: !isLast,
            issuing: issuing.contains(face.id),
            lightsOnAppear: settled.map { !$0.contains(face.id) } ?? false,
            onPress: issuing.contains(face.id) ? nil : onOpen.map { open in { open(face.id) } },
            onSlot: onSlot.map { slot in { slot(face.id) } }
        ) {
            zone(face).environment(\.passFaceWaits, !isMade)
        }
        .recordsSnapshotFrame("pass-\(face.id)")
        .onPreferenceChange(PassExtra.self) { [heights] in heights.measured(extra: $0, of: face.id) }
        // Whole hundredths: on its way a height comes back 0.00000000000003
        // off, and each was a change that drew the whole stack again (18 Dec)
        .onGeometryChange(for: CGFloat.self) { ($0.size.height * 100).rounded() / 100 } action: { height in
            heights.measured(resting: height, of: face.id)
            // After this update: what it slides next is a change
            if isLast, !isMeasured { Task { @MainActor in isMeasured = true } }
        }
    }
}

extension EnvironmentValues {
    /// A covered pass's face isn't made yet (`PassStack`): its picture waits,
    /// its zone is as tall as it will be. The ground's glows are drawn to a
    /// pass's height, so one that changes later changes its colours (1.0
    /// (79), 18 Dec)
    @Entry var passFaceWaits = false
}
