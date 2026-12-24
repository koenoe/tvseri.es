import Core
import SwiftUI

/// An opened pass and its blocks. On one column both scroll together, the
/// page following the pass on its way; open wide the pass stands at the
/// left, centred, and its blocks scroll at the right. They take touches only
/// at rest.
struct PassOpened<Face: View, Blocks: View>: View {
    let id: String
    @ViewBuilder let pass: () -> Face
    @ViewBuilder let blocks: () -> Blocks

    @Environment(\.passFlight) private var flight
    @State private var passHeight: CGFloat = PassHead.unmeasured
    @State private var position = ScrollPosition(edge: .top)

    private var room: PassRoom { flight?.room ?? PassRoom() }

    var body: some View {
        // Nothing here reads how far it is: a page must not be made out again
        // as its pass sets off or a part of it is added (35 ms, 18 Dec)
        Group {
            if room.isBeside {
                ZStack(alignment: .topLeading) {
                    ScrollView {
                        PassPageBlocks(id: id, blocks: blocks())
                            .recordsSnapshotFrame("pass-page")
                            .padding(.leading, PassRoom.blocksLeft)
                            .padding(.trailing, room.pageTrailing)
                            .padding(.top, room.openTop)
                            .padding(.bottom, Spacing.s32)
                    }
                    .scrollIndicators(.hidden)
                    // The bar is empty here: no band across the window, what
                    // scrolls off fades out itself (`PassUnderBar`)
                    .scrollEdgeEffectHidden(true, for: .top)
                    .scrollPosition($position)
                    .onScrollPhaseChange { _, phase in if phase != .idle { flight?.takesScroll() } }
                    .onAppear { takeItsPlace(under: nil) }
                    .onScrollGeometryChange(for: Scrolled.self, of: Scrolled.init) { old, now in
                        flight?.scrolled(id, to: now.offset, passHeight: nil, isResized: old.room != now.room)
                    }
                    face
                        .frame(width: PassRoom.besideWidth)
                        .modifier(PassPageTravels(id: id))
                        .padding(.leading, PassRoom.besideLeft)
                        .frame(maxHeight: .infinity)
                }
                // At the left without a block beside it too
                .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                ScrollView {
                    VStack(alignment: .leading, spacing: PassScroll.gap) {
                        face
                            .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { height in
                                passHeight = height
                                takeItsPlace(under: height)
                            }
                        PassPageBlocks(id: id, blocks: blocks())
                    }
                    .recordsSnapshotFrame("pass-page")
                    .padding(.leading, room.bleed.leading + room.side)
                    .padding(.trailing, room.pageTrailing)
                    .padding(.top, room.openTop)
                    .padding(.bottom, Spacing.s32 + room.bleed.bottom)
                }
                .scrollIndicators(.hidden)
                .scrollPosition($position)
                .onScrollPhaseChange { _, phase in if phase != .idle { flight?.takesScroll() } }
                .onScrollGeometryChange(for: Scrolled.self, of: Scrolled.init) { old, now in
                    flight?.scrolled(id, to: now.offset, passHeight: passHeight, isResized: old.room != now.room)
                }
                .modifier(PassPageTravels(id: id))
            }
        }
        .ignoresSafeArea(.container, edges: .bottom)
        .modifier(PassPageRests(id: id))
    }

    private nonisolated struct Scrolled: Equatable, Sendable {
        let offset: CGFloat
        let room: CGSize

        init(_ geometry: ScrollGeometry) {
            offset = geometry.contentOffset.y + geometry.contentInsets.top
            room = geometry.containerSize
        }
    }

    /// After a fold the page goes on where the form before it was
    private func takeItsPlace(under passHeight: Double?) {
        guard let offset = flight?.keptOffset(passHeight: passHeight) else { return }
        position.scrollTo(y: offset)
    }

    private var face: some View {
        PassPageFace(id: id, pass: pass())
    }
}

/// The page's copy of its pass, its room kept until it's made
struct PassPageFace<Face: View>: View {
    let id: String
    let pass: Face

    @Environment(\.passFlight) private var flight

    var body: some View {
        if flight?.parts.isMade(.head, of: id) ?? true {
            pass
        } else {
            Color.clear.frame(height: flight?.height(of: id))
        }
    }
}

/// The page's blocks, once they're made
private struct PassPageBlocks<Blocks: View>: View {
    let id: String
    let blocks: Blocks

    @Environment(\.passFlight) private var flight

    var body: some View {
        if flight?.parts.isMade(.page, of: id) ?? true { blocks }
    }
}

/// An opened pass's zone, its room kept until it's made
struct PassZoneRoom<Zone: View>: View {
    let id: String
    @ViewBuilder let zone: () -> Zone

    @Environment(\.passFlight) private var flight
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if let flight, !flight.parts.isMade(.zone, of: id) {
            Color.clear.frame(height: max(0, flight.height(of: id) - PassHead.height(at: typeSize) - Spacing.s8 - Spacing.s16))
        } else {
            zone()
        }
    }
}
