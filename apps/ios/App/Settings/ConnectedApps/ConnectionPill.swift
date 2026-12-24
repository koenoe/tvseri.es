import Core
import SwiftUI

/// A card's pill (`AppPill`): its state, in the brand's fill when connected
/// and the danger wash when the member should look.
struct ConnectionPill: View {
    let pill: ConnectionCard.Pill
    let colours: ConnectionCard.Colours.Pill

    var body: some View {
        Text(verbatim: pill.word)
            .kitFont(.caption, weight: .medium)
            .lineLimit(1)
            .padding(.horizontal, 10)
            .frame(height: 24)
            .foregroundStyle(ink)
            .background(fill, in: .capsule)
            .overlay {
                switch pill.tone {
                case .connected: EmptyView()
                case .unavailable: Capsule().strokeBorder(.white.opacity(0.08), lineWidth: 1)
                case .warning: Capsule().strokeBorder(Color(.sRGB, red: 1, green: 120 / 255, blue: 120 / 255).opacity(0.25), lineWidth: 1)
                }
            }
            .contentTransition(.opacity)
    }

    private var fill: Color {
        switch pill.tone {
        case .connected: Color(hex: colours.fill, fallback: .white.opacity(0.1))
        case .unavailable: .white.opacity(0.06)
        case .warning: Color(.sRGB, red: 1, green: 100 / 255, blue: 100 / 255).opacity(0.14)
        }
    }

    private var ink: Color {
        switch pill.tone {
        case .connected: Color(hex: colours.ink, fallback: .white)
        case .unavailable: .white.opacity(0.6)
        case .warning: Color(.danger)
        }
    }
}
