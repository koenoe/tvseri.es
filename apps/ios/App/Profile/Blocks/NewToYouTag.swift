import SwiftUI

/// Web `NewToYouTag` (`blocks/NewToYouTag.tsx`): green-tinted sparkle capsule
/// marking series a visitor hasn't tracked yet (`hero`, `art`, `inline`).
struct NewToYouTag: View {
    enum Variant {
        case hero
        case art
        case inline
    }

    var variant: Variant = .inline
    var compact = false

    @Environment(\.redactionReasons) private var redaction

    private static let greenInk = Color(.sRGB, red: 185 / 255, green: 236 / 255, blue: 149 / 255)
    private static let greenFill = Color(.sRGB, red: 143 / 255, green: 220 / 255, blue: 90 / 255)
    private static let darkGlass = Color(.sRGB, red: 15 / 255, green: 21 / 255, blue: 17 / 255)

    var body: some View {
        HStack(spacing: iconGap) {
            GlyphIcon(glyph: variant == .hero ? .sparkle13 : .sparkle10, size: variant == .hero ? 13 : 10)
            if !compact {
                Text("New to you")
                    .kitFont(.caption, weight: .medium)
                    .lineLimit(1)
            }
        }
        .foregroundStyle(Self.greenInk)
        .fixedSize(horizontal: true, vertical: false)
        .padding(.leading, compact ? leadingCompactPadding : leadingPadding)
        .padding(.trailing, compact ? leadingCompactPadding : trailingPadding)
        .frame(height: height)
        .background {
            switch variant {
            case .hero, .art:
                Capsule()
                    .fill(Self.darkGlass.opacity(0.8))
                    .overlay { Capsule().fill(Self.greenFill.opacity(0.18)) }
                    .shadow(color: .black.opacity(0.7), radius: 7, y: 3)
            case .inline:
                Capsule()
                    .fill(Self.greenFill.opacity(0.13))
            }
        }
        // A ghost carries no green: on a placeholder answer it's a flat ghost
        // in its own shape (owner, 9 Dec).
        .ghostFace(Capsule(), active: redaction.contains(.placeholder))
        .accessibilityLabel("New to you")
    }

    private var height: CGFloat {
        variant == .hero ? 32 : 20
    }

    private var iconGap: CGFloat {
        switch variant {
        case .hero: 6
        case .art: 4
        case .inline: 5
        }
    }

    private var leadingPadding: CGFloat {
        switch variant {
        case .hero: 11
        case .art: 6
        case .inline: 7
        }
    }

    private var trailingPadding: CGFloat {
        switch variant {
        case .hero: 12
        case .art: 7
        case .inline: 8
        }
    }

    private var leadingCompactPadding: CGFloat {
        variant == .hero ? 9.5 : 5
    }
}
