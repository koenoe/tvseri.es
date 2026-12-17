import SwiftUI

/// The wallet (spec §1.2): each pass behind shows its head, 96 apart in
/// the order they were connected; the front one, the newest activity,
/// sits under the heads in the flow. Every pass behind ends where the
/// front one ends, so the stack has one bottom edge; its height is
/// (n − 1) × 96 + the front pass's. A head behind brings its pass to the
/// front (`onFront`); the reorder travels from where each pass is (`move`),
/// so it can be caught mid-way.
struct PassWallet<Zone: View>: View {
    /// In the order they were connected
    let faces: [PassFace]
    let front: PassFace.ID
    /// The front pass's chevron (closed pushes, else down)
    var chevron: PassHead.Chevron = .none
    /// Passes being issued
    var issuing: Set<PassFace.ID> = []
    /// How far below its place a new pass starts its rise
    var riseFrom: CGFloat = 240
    /// What may be issued here, prewarmed as the wallet appears
    var candidates: [PassFace] = []
    /// Off for the prewarm's own unseen wallet
    var prewarms = true
    let onFront: (PassFace.ID) -> Void
    var onOpen: ((PassFace.ID) -> Void)?
    @ViewBuilder let zone: (PassFace) -> Zone

    @State private var frontHeight: CGFloat = 122
    /// Passes already in the wallet: any other appearing was just issued
    @State private var settled: Set<PassFace.ID>?

    static var headStep: CGFloat { PassHead.height }

    var body: some View {
        let behind = faces.filter { $0.id != front }.map(\.id)
        ZStack(alignment: .top) {
            ForEach(faces) { face in
                let isFront = face.id == front
                let slot = isFront ? behind.count : behind.firstIndex(of: face.id) ?? 0
                pass(face, isFront: isFront)
                    .offset(y: CGFloat(slot) * Self.headStep)
                    .zIndex(isFront ? 1000 : Double(slot))
                    .transition(.passIssue(from: riseFrom))
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: CGFloat(behind.count) * Self.headStep + frontHeight, alignment: .top)
        .background(alignment: .top) {
            if prewarms { PassPrewarm(candidates: candidates) }
        }
        .animation(PassMotion.move, value: front)
        .animation(PassMotion.move, value: frontHeight)
        .onAppear { settled = settled ?? Set(faces.map(\.id)) }
        .onChange(of: faces.map(\.id)) { _, ids in
            // After this frame: a pass appearing now lights first
            Task { @MainActor in settled = Set(ids) }
        }
    }

    private func pass(_ face: PassFace, isFront: Bool) -> some View {
        Pass(
            face: face,
            depth: isFront ? .front : .behind,
            chevron: isFront && !issuing.contains(face.id) ? chevron : .none,
            issuing: issuing.contains(face.id),
            height: isFront ? nil : frontHeight,
            lightsOnAppear: settled.map { !$0.contains(face.id) } ?? false,
            onHead: isFront ? onOpen.map { open in { open(face.id) } } : { onFront(face.id) }
        ) {
            zone(face)
        }
        .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
            if isFront, height != frontHeight { frontHeight = height }
        }
    }
}
