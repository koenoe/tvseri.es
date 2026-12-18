import Core
import SwiftUI

extension EnvironmentValues {
    /// The opened pass's block colours (the server's `opened.block`)
    @Entry var passBlock: PassLook.Opened.Block?
}

extension View {
    /// A block under an opened pass: a light see-through layer of its
    /// colour, radius 20, 16 in, no blur. `index`: its turn to come up.
    /// `rows`: it holds rows with their own room above and below.
    func passBlock(_ id: String, _ index: Int, rows: Bool = false) -> some View {
        modifier(PassBlock(rows: rows)).recordsSnapshotFrame("block-\(index)").modifier(PassBlockArrives(id: id, index: index))
    }
}

extension View {
    /// A block's rows until the detail is in: ghosts at their place, their
    /// pulse waiting for the pass to land
    func passGhost(_ active: Bool) -> some View { modifier(PassGhost(active: active)) }
}

private struct PassGhost: ViewModifier {
    let active: Bool

    @Environment(\.passFlight) private var flight

    func body(content: Content) -> some View {
        // Two views, one over the other: the ghost leaves as a ghost, its
        // stand-in words never readable
        ZStack(alignment: .topLeading) {
            content
                .placeholderPage(active)
                .ghostPulse(active && flight?.settled != nil)
                .id(active)
                .transition(.opacity)
        }
        .animation(PassMotion.easeOut(0.22), value: active)
    }
}

/// What's under an opened pass didn't load: the words and Try again at its
/// place; the pass and its account keep working
struct PassPageFailed: View {
    let id: String
    let part: String
    let onRetry: () async -> Void

    var body: some View {
        RetryLine(message: "\(part) didn\u{2019}t load.", retry: onRetry)
            .modifier(PassBlockArrives(id: id, index: 0))
            .transition(.opacity)
    }
}

private struct PassBlock: ViewModifier {
    let rows: Bool

    @Environment(\.passBlock) private var look

    func body(content: Content) -> some View {
        content
            .padding(.horizontal, Spacing.s16)
            .padding(.vertical, rows ? Spacing.s4 : Spacing.s16)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background {
                // The rim: a hairline of light along the top edge, as a
                // shape: an inner shadow is drawn on a surface of its own,
                // a frame missed per block
                RoundedRectangle(cornerRadius: 20)
                    .fill(look?.fill ?? .white.opacity(0.05))
                    .overlay { PassBlockRim().fill(look?.rim ?? .clear) }
            }
            // A ghost taller than its answer leaves inside its block
            .clipShape(.rect(cornerRadius: 20))
    }
}

/// What a block's shape leaves free moved one down: its top edge's light
private struct PassBlockRim: Shape {
    nonisolated func path(in rect: CGRect) -> Path {
        let block = Path(roundedRect: rect, cornerRadius: 20, style: .continuous)
        return block.subtracting(block.offsetBy(dx: 0, dy: 1))
    }
}

extension PassMotion {
    /// A change inside a block: 368 ms, no overshoot
    static let block = Animation.smooth(duration: 0.368)
}
