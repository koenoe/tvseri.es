import SwiftUI

/// A pass's head (spec §1.1), 96 tall: the logo tile (44, radius 12), the
/// name (`title3`, one line), the right slot and the chevron in a 44 row;
/// under them the status line across the width, an 8 dot then `meta` in
/// white/85, one line that never wraps.
struct PassHead: View {
    enum Chevron {
        case none
        /// Pushes its page (closed)
        case right
        /// Opens its page under the wallet; turns 180° while open
        case down(open: Bool)
    }

    let face: PassFace
    var chevron: Chevron = .none
    /// The logo breathes while the pass is being issued
    var breathing = false

    static let height: CGFloat = 96

    var body: some View {
        VStack(alignment: .leading, spacing: Spacing.s6) {
            HStack(spacing: Spacing.s12) {
                PassLogoTile(logo: face.logo, name: face.name, breathing: breathing)
                Text(verbatim: face.name)
                    .kitFont(.title3)
                    .foregroundStyle(.white)
                    .lineLimit(1)
                    .frame(maxWidth: .infinity, alignment: .leading)
                slot
                chevronMark
            }
            .frame(height: 44)
            HStack(spacing: Spacing.s8) {
                StatusDot(kind: face.dot)
                Text(verbatim: face.status)
                    .kitFont(.meta)
                    .foregroundStyle(.white.opacity(0.85))
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .recordsSnapshotFrame("pass-status-\(face.id)")
            }
            .frame(height: 24)
        }
        .padding([.top, .horizontal], Spacing.s16)
        .frame(height: Self.height, alignment: .top)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private var slot: some View {
        switch face.slot {
        case .none:
            EmptyView()
        case let .pill(word):
            Text(verbatim: word)
                .kitFont(.caption, weight: .semibold)
                .foregroundStyle(face.look.pillInk)
                .padding(.horizontal, 10) // the spec's s10; no token between 8 and 12
                .frame(height: 24)
                .background(face.look.pillFill, in: .capsule)
                .fixedSize()
                .transition(.scale(scale: 0.86).combined(with: .opacity).animation(PassMotion.pop))
        case .connect:
            // Its button is the pass's own, beside the head's (`Pass`):
            // the name keeps room for it
            Color.clear.frame(width: 140 - Spacing.s12, height: 1)
        }
    }

    @ViewBuilder
    private var chevronMark: some View {
        switch chevron {
        case .none:
            EmptyView()
        case .right:
            GlyphIcon(glyph: .chevronRight16, size: 14)
                .foregroundStyle(.white.opacity(0.4))
                .accessibilityHidden(true)
        case let .down(open):
            GlyphIcon(glyph: .chevronRight16, size: 14)
                .rotationEffect(.degrees(open ? 270 : 90))
                .animation(PassMotion.easeOut(0.24), value: open)
                .foregroundStyle(.white.opacity(0.4))
                .accessibilityHidden(true)
        }
    }
}

/// The head's logo tile: 44, radius 12. While the pass is being issued it
/// breathes (scale 1 → 1.05, 1.6 s, alternating); Reduce Motion: still.
private struct PassLogoTile: View {
    let logo: PassLogo
    let name: String
    let breathing: Bool

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var inhaled = false

    var body: some View {
        tile
            .scaleEffect(inhaled ? 1.05 : 1)
            .onChange(of: breathing && !reduceMotion, initial: true) { _, breathes in
                if breathes {
                    withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) { inhaled = true }
                } else {
                    withAnimation(PassMotion.easeOut(0.2)) { inhaled = false }
                }
            }
            .accessibilityHidden(true)
    }

    @ViewBuilder
    private var tile: some View {
        switch logo {
        case let .url(url): ServiceLogo(logo: url, name: name, size: 44, cornerRadius: 12)
        case let .mark(mark): ServiceLogo(mark: mark, size: 44, cornerRadius: 12)
        }
    }
}
