import Core
import SwiftUI

/// Web `ActionBar` (`library/_components/ActionBar.tsx`): Liquid Glass floating pill
/// with selected count, primary white action capsule, and `Cancel` bordered capsule
/// in Open Wide (`kitWide`).
struct ProfileLibraryBulkBar: View {
    let selectedCount: Int
    let action: ProfileLibrary.BulkAction
    let isApplying: Bool
    var onApply: () -> Void
    var onCancel: () -> Void

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let countText = kitWide
            ? "\(selectedCount) series selected"
            : "\(selectedCount) selected"

        HStack(spacing: Spacing.s12) {
            if selectedCount == 0 && kitWide {
                GlyphIcon(glyph: .info14, size: 14)
                    .foregroundStyle(.white.opacity(0.6))
                    .accessibilityHidden(true)
                Text("Tap posters to select series.")
                    .kitFont(.bodySm, weight: .medium)
                    .foregroundStyle(.white.opacity(0.8))
                    .lineLimit(1)
                Spacer(minLength: 0)
            } else {
                Text(countText)
                    .kitFont(kitWide ? .bodySm : .meta, weight: .semibold)
                    .monospacedDigit()
                    .foregroundStyle(.white)
                    .lineLimit(1)

                Spacer(minLength: 0)

                Button(action: onApply) {
                    HStack(spacing: Spacing.s8) {
                        if isApplying {
                            ProgressView()
                                .tint(Color.ink)
                                .scaleEffect(0.85)
                        } else {
                            GlyphIcon(glyph: actionGlyph, size: 16)
                                .accessibilityHidden(true)
                        }
                        Text(kitWide ? action.label : action.shortLabel)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                }
                .buttonStyle(.primaryCapsule(.sm, leadingIcon: true, fullWidth: false))
                .disabled(isApplying)
            }

            if kitWide {
                Button("Cancel", action: onCancel)
                    .buttonStyle(.borderedCapsule(.sm, leadingIcon: false))
            }
        }
        .padding(.leading, Spacing.s20)
        .padding(.trailing, 10)
        .frame(height: kitWide ? 56 : 60)
        .glassEffect(.regular, in: .capsule)
        .shadow(color: .black.opacity(0.45), radius: 20, y: 10)
    }

    private var actionGlyph: Glyph {
        switch action.kind {
        case .favouritesAdd, .favouritesRemove: .heart16
        case .resume, .unstop: .play16
        case .stop: .stop16
        case .watchlistRemove: .bookmark20
        case .unknown: .check16
        }
    }
}
