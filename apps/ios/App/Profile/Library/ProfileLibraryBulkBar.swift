import Core
import SwiftUI

/// Web `ActionBar` (`library/_components/ActionBar.tsx`): `#0f1314` dark floating
/// pill with hairline rim, selected count, primary white action capsule, and
/// `Cancel` outline capsule in Open Wide (`kitWide`).
struct ProfileLibraryBulkBar: View {
    let selectedCount: Int
    let action: ProfileLibrary.BulkAction
    let isApplying: Bool
    var onApply: () -> Void
    var onCancel: () -> Void

    @Environment(\.kitWide) private var kitWide

    var body: some View {
        let barColor = Color(.sRGB, red: 15 / 255, green: 19 / 255, blue: 20 / 255)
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
                            .kitFont(kitWide ? .bodySm : .meta, weight: .semibold)
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                    }
                    .foregroundStyle(Color.ink)
                    .padding(.leading, kitWide ? 16 : 12)
                    .padding(.trailing, kitWide ? 18 : 14)
                    .frame(height: 40)
                    .background(.white, in: .capsule)
                }
                .buttonStyle(.plain)
                .disabled(isApplying)
            }

            if kitWide {
                Button("Cancel", action: onCancel)
                    .kitFont(.meta, weight: .semibold)
                    .foregroundStyle(.white)
                    .padding(.horizontal, 14)
                    .frame(height: 36)
                    .overlay {
                        Capsule().strokeBorder(.white.opacity(0.2), lineWidth: 2)
                    }
                    .buttonStyle(.plain)
            }
        }
        .padding(.leading, Spacing.s20)
        .padding(.trailing, 10)
        .frame(height: kitWide ? 56 : 60)
        .background(barColor, in: .capsule)
        .overlay {
            Capsule().strokeBorder(.white.opacity(0.1), lineWidth: 1)
        }
        .shadow(color: .black.opacity(0.8), radius: 20, y: 12)
    }

    private var actionGlyph: Glyph {
        switch action.kind {
        case .favouritesAdd, .favouritesRemove: .heart16
        case .resume: .play16
        case .stop: .stop16
        case .watchlistRemove: .bookmark20
        case .unknown: .check16
        }
    }
}
