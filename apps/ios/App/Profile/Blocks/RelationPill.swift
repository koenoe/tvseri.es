import Core
import SwiftUI

/// Web `RelationPill` (`favourites/RelationPill.tsx` & `TileOverlays.tsx`):
/// exact 6 visitor relation treatments for open Favourites slices (`slice`) and
/// compact Library tiles (`tile`).
struct RelationPill: View {
    enum Variant {
        case slice
        case tile
    }

    let badge: ProfileRelationBadge
    var variant: Variant = .slice

    private static let greenTint = Color(.sRGB, red: 143 / 255, green: 220 / 255, blue: 90 / 255)
    private static let bothLoveText = Color(.sRGB, red: 201 / 255, green: 242 / 255, blue: 173 / 255)
    private static let newText = Color(.sRGB, red: 185 / 255, green: 236 / 255, blue: 149 / 255)

    var body: some View {
        let iconSize: CGFloat = variant == .slice ? 13 : 11

        HStack(spacing: variant == .slice ? Spacing.s6 : 4) {
            GlyphIcon(glyph: glyph, size: iconSize)
            Text(badge.label)
                .font(
                    Font.custom(
                        KitFont.Face.inter.name,
                        size: variant == .slice ? 12 : 10.5,
                        relativeTo: .caption
                    )
                    .weight(variant == .slice ? .medium : .semibold)
                )
                .lineLimit(1)
        }
        .foregroundStyle(textColor)
        .padding(.horizontal, variant == .slice ? Spacing.s12 : Spacing.s6)
        .frame(height: variant == .slice ? 32 : 24)
        .background(backgroundColor, in: .capsule)
        .overlay {
            if let ring = ringColor {
                Capsule().strokeBorder(ring, lineWidth: 1)
            }
        }
        .shadow(
            color: badge.kind == .bothLove ? Self.greenTint.opacity(0.18) : .black.opacity(0.15),
            radius: badge.kind == .bothLove ? 7 : 6,
            y: badge.kind == .bothLove ? 0 : 4
        )
    }

    private var glyph: Glyph {
        switch badge.kind {
        case .bothLove: .heart13
        case .new, .unknown: .sparkle13
        case .seen: .complete13
        case .watching: .eye13
        case .watchlist: .bookmark13
        case .bothStopped: .stop13
        }
    }

    private var textColor: Color {
        switch badge.kind {
        case .bothLove: Self.bothLoveText
        case .new: Self.newText
        default: .white.opacity(0.85)
        }
    }

    private var backgroundColor: Color {
        switch (variant, badge.kind) {
        case (.slice, .bothLove):
            Self.greenTint.opacity(0.20)
        case (.slice, .new):
            Self.greenTint.opacity(0.14)
        case (.slice, _):
            .white.opacity(0.08)
        case (.tile, .bothLove):
            Color(.sRGB, red: 36 / 255, green: 52 / 255, blue: 24 / 255, opacity: 0.90)
        case (.tile, .new):
            Color(.sRGB, red: 26 / 255, green: 40 / 255, blue: 20 / 255, opacity: 0.85)
        case (.tile, _):
            Color(.sRGB, red: 15 / 255, green: 20 / 255, blue: 20 / 255, opacity: 0.75)
        }
    }

    private var ringColor: Color? {
        switch badge.kind {
        case .bothLove: Self.greenTint.opacity(0.40)
        case .new: Self.greenTint.opacity(0.22)
        default: .white.opacity(0.08)
        }
    }
}
