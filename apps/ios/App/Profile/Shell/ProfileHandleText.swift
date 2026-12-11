import SwiftUI

/// Fitted Plus Jakarta Sans `@username` handle matching web `Handle.tsx` & `handleFit.ts`
/// (its compact size: the full one left with the landing's header).
struct ProfileHandleText: View {
    let username: String

    @State private var containerWidth: CGFloat = 336

    var body: some View {
        let baseSize = Self.fittedFontSize(username: username, width: max(120, containerWidth))
        let atScale: CGFloat = 0.75
        let atText = Text("@")
            .font(.custom(KitFont.Face.jakarta.name, size: baseSize * atScale))
            .foregroundStyle(.white.opacity(0.4))
        let nameText = Text(username)
            .font(.custom(KitFont.Face.jakarta.name, size: baseSize))
            .foregroundStyle(.white)

        HStack(spacing: Spacing.s2) {
            atText
            nameText
                .tracking(-0.03 * baseSize)
        }
        .lineLimit(1)
        .truncationMode(.tail)
        .frame(maxWidth: .infinity, minHeight: 40, alignment: .leading)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width in
            if width > 0 && abs(containerWidth - width) > 0.5 { containerWidth = width }
        }
        .accessibilityAddTraits(.isHeader)
        .accessibilityLabel("@\(username)")
    }

    nonisolated static func fittedFontSize(username: String, width: CGFloat) -> CGFloat {
        let (maxSize, minSize, atScale, atAdvance): (CGFloat, CGFloat, CGFloat, CGFloat) = (32, 16, 0.75, 0.96)
        var em = atScale * atAdvance
        for ch in username {
            em += (advance[ch] ?? 0.929) - 0.03
        }
        let fitted = (width - 2) / max(em, 1)
        return min(maxSize, max(minSize, fitted))
    }

    private nonisolated static let advance: [Character: CGFloat] = [
        "-": 0.634, "0": 0.7, "1": 0.413, "2": 0.596, "3": 0.612, "4": 0.662,
        "5": 0.614, "6": 0.604, "7": 0.564, "8": 0.633, "9": 0.604,
        "a": 0.583, "b": 0.673, "c": 0.611, "d": 0.673, "e": 0.611, "f": 0.41,
        "g": 0.648, "h": 0.599, "i": 0.26, "j": 0.26, "k": 0.586, "l": 0.26,
        "m": 0.929, "n": 0.599, "o": 0.651, "p": 0.673, "q": 0.673, "r": 0.386,
        "s": 0.515, "t": 0.421, "u": 0.599, "v": 0.582, "w": 0.912, "x": 0.582,
        "y": 0.602, "z": 0.492,
    ]
}
